package com.portal.security;

import java.nio.charset.StandardCharsets;
import java.util.Date;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.portal.entity.Role;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import lombok.Getter;
import lombok.Setter;


@Component
@Getter @Setter
public class JwtUtil {
	
	private final SecretKey signingKey;
	private final long expirationMs;

	public JwtUtil(
			@Value("${jwt.secret}") String secret,
			@Value("${jwt.expiration-ms}") long expirationMs
	) {
		this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
		this.expirationMs = expirationMs;
	}
	

	public String generateToken(String username, Role role) {
		return generateToken(username, role, null);
	}

	public String generateToken(String username, Role role, Long sessionId) {
		Date now = new Date();
		Date expiry = new Date(now.getTime() + expirationMs);

		var builder = Jwts.builder()
				.subject(username)
				.claim("role", role.name())
				.issuedAt(now)
				.expiration(expiry);
		if (sessionId != null) {
			builder.claim("sid", sessionId);
		}
		return builder.signWith(signingKey).compact();
	}
	
	private Claims parseClaims(String token) {
		return Jwts.parser()
				.verifyWith(signingKey)
				.build()
				.parseSignedClaims(token)
				.getPayload();
	}
	
	public String extractUsername(String token) {
		return parseClaims(token).getSubject();
	}
	
	public String extractRole(String token) {
		Object role = parseClaims(token).get("role");
		return role != null ? role.toString() : null;
	}

	public Long extractSessionId(String token) {
		Object sid = parseClaims(token).get("sid");
		if (sid instanceof Number num) {
			return num.longValue();
		}
		if (sid instanceof String str) {
			try {
				return Long.parseLong(str);
			} catch (NumberFormatException ex) {
				return null;
			}
		}
		return null;
	}
	
	public boolean isTokenValid(String token) {
		try {
			Claims claims = parseClaims(token);
			return claims.getExpiration().after(new Date());
			
		} catch (JwtException | IllegalArgumentException ex) {
			return false;
		}
	}

}
