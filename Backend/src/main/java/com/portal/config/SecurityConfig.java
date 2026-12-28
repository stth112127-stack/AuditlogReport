package com.portal.config;

import java.util.List;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.portal.response.APIResponseBuilder;
import com.portal.security.JwtAuthFilter;
import com.portal.service.AuditLogService;

import jakarta.servlet.http.HttpServletResponse;
import tools.jackson.databind.ObjectMapper;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

	private final JwtAuthFilter jwtAuthFilter;
	private final ObjectMapper objMapper;
	private final AuditLogService auditLogService;

	public SecurityConfig(JwtAuthFilter jwtAuthFilter, ObjectMapper objMapper, AuditLogService auditLogService) {
		this.jwtAuthFilter = jwtAuthFilter;
		this.objMapper = objMapper;
		this.auditLogService = auditLogService;
	}

	@Bean
	public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
		http
		.cors(cors -> cors.configurationSource(corsConfigurationSource()))
		.csrf(AbstractHttpConfigurer::disable)
		.authorizeHttpRequests(auth -> auth
				.requestMatchers("/api/auth/**").permitAll()
				.requestMatchers("/api/user/**").hasAnyRole("USER", "ADMIN", "SUPERADMIN")
				.requestMatchers("/api/admin/**").hasAnyRole("ADMIN", "SUPERADMIN")
				.requestMatchers("/api/superadmin/**").hasRole("SUPERADMIN")
				.anyRequest().authenticated()
				)
		.exceptionHandling(ex -> ex
				
				
				.authenticationEntryPoint((request, response, authException) -> {
					response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
					response.setContentType(MediaType.APPLICATION_JSON_VALUE);
					var body = APIResponseBuilder.error(401, "Unauthorized: Access token is missing or invalid");
					objMapper.writeValue(response.getOutputStream(), body);
				})
				.accessDeniedHandler((request, response, authException) -> {
					Authentication currentAuth = SecurityContextHolder.getContext().getAuthentication();
					String actor = (currentAuth != null && currentAuth.getName() != null)
							? currentAuth.getName()
							: "anonymous";
					auditLogService.log(
							actor,
							"ACCESS_DENIED",
							request.getRequestURI(),
							403,
							"Forbidden attempt on " + request.getMethod() + " " + request.getRequestURI(),
							request
					);

					response.setStatus(HttpServletResponse.SC_FORBIDDEN);
					response.setContentType(MediaType.APPLICATION_JSON_VALUE);
					var body = APIResponseBuilder.error(403, "Forbidden: You do not have permission");
					objMapper.writeValue(response.getOutputStream(), body);
				})
		)
		.sessionManagement(session -> session
				.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
				)
		.addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

		return http.build();
	}

	@Bean
	public CorsConfigurationSource corsConfigurationSource() {
		CorsConfiguration config = new CorsConfiguration();
		config.setAllowedOrigins(List.of("http://localhost:5173"));
		config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
		config.setAllowedHeaders(List.of("Authorization", "Content-Type"));
		config.setAllowCredentials(true);

		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/**", config);
		return source;
	}

	@Bean
	public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
		return config.getAuthenticationManager();
	}

	@Bean
	public PasswordEncoder passwordEncoder() {
		return new BCryptPasswordEncoder();
	}
}
