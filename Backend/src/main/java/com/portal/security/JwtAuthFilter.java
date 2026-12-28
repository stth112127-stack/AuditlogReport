package com.portal.security;

import java.io.IOException;
import java.time.Instant;
import java.util.Collection;
import java.util.List;

import org.springframework.context.annotation.Lazy;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.portal.repository.UserSessionRepository;
import com.portal.response.APIResponseBuilder;
import com.portal.service.AuthServiceImpl;
import com.portal.service.CustomUserDetailsService;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.Getter;
import lombok.Setter;
import tools.jackson.databind.ObjectMapper;

@Component
@Getter @Setter
public class JwtAuthFilter extends OncePerRequestFilter{

		private final JwtUtil jwtUtil;
		private final CustomUserDetailsService userDetailsService;
		private final AuthServiceImpl authService;
		private final UserSessionRepository sessionRepo;
		private final ObjectMapper objMapper;


		public JwtAuthFilter (JwtUtil jwtUtil,CustomUserDetailsService userDetailsService,
				@Lazy AuthServiceImpl authService, UserSessionRepository sessionRepo, ObjectMapper objMapper) {
			this.jwtUtil = jwtUtil;
			this.userDetailsService = userDetailsService;
			this.authService = authService;
			this.sessionRepo = sessionRepo;
			this.objMapper = objMapper;

		}
	
	@Override
	protected void doFilterInternal(HttpServletRequest request, 
							HttpServletResponse response,
							FilterChain filterChain)
			throws ServletException, IOException {
		
			String authHeader = request.getHeader("Authorization");
			
			if(authHeader == null ||!authHeader.startsWith("Bearer ")) {
				filterChain.doFilter(request, response);
				return;
			}
			
			String token = authHeader.substring(7).trim();
			
			if(token.isEmpty()) {
				filterChain.doFilter(request, response);
				return;
			}
			if(authService.isAccessTokenRevoked(token)) {
				writeUnauthorized(response, "Token has been revoked. Please login again.");
				return;
			}
			
			if(!jwtUtil.isTokenValid(token)) {
				filterChain.doFilter(request, response);
				return;
			}

			Long sessionId = jwtUtil.extractSessionId(token);
			if (sessionId != null) {
				var optSession = sessionRepo.findById(sessionId);
				if (optSession.isEmpty()
						|| optSession.get().isRevoked()
						|| Instant.now().isAfter(optSession.get().getExpiresAt())) {
					writeUnauthorized(response, "Session has been revoked. Please login again.");
					return;
				}
			}
			
			String userName = jwtUtil.extractUsername(token);
			if(userName != null && SecurityContextHolder.getContext().getAuthentication() == null) {
				UserDetails  userDetails = userDetailsService.loadUserByUsername(userName);
				
				String roleClaim = jwtUtil.extractRole(token);
				Collection<?extends GrantedAuthority> authorities = resolveAuthorities(roleClaim, userDetails);
				UsernamePasswordAuthenticationToken authToken = 
						              new UsernamePasswordAuthenticationToken(userDetails, null, authorities);
				authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
				
				SecurityContextHolder.getContext().setAuthentication(authToken);
			  }
			filterChain.doFilter(request, response);
				
			}
			
			private Collection<?extends GrantedAuthority> resolveAuthorities(String roleClaim,UserDetails userDetails){
				if(roleClaim != null && !roleClaim.isBlank()) {
					String normalized = roleClaim.startsWith("ROLE_")? roleClaim: "ROLE_"+roleClaim.trim().toString();
					return List.of(new SimpleGrantedAuthority(normalized));
				}
				return userDetails.getAuthorities();
			}
			
			private void writeUnauthorized(HttpServletResponse response, String message) throws IOException {
				response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
				response.setContentType(MediaType.APPLICATION_JSON_VALUE);
				var body = APIResponseBuilder.error(401, message);
				objMapper.writeValue(response.getOutputStream(), body);
			}
		

	
}
