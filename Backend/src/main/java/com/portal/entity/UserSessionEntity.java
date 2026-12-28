package com.portal.entity;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "user_sessions")
@Getter @Setter @NoArgsConstructor
public class UserSessionEntity {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private long id;

	@Column(nullable = false, length = 100)
	private String userEmail;

	@Column(nullable = false, unique = true, length = 100)
	private String refreshToken;

	@Column(length = 64)
	private String ipAddress;

	@Column(length = 100)
	private String deviceLabel;

	@Column(length = 255)
	private String userAgent;

	@Column(nullable = false)
	private Instant createdAt;

	@Column(nullable = false)
	private Instant expiresAt;

	@Column(nullable = false)
	private boolean revoked = false;

	public UserSessionEntity(
			String userEmail,
			String refreshToken,
			String ipAddress,
			String deviceLabel,
			String userAgent,
			Instant expiresAt) {
		this.userEmail = userEmail;
		this.refreshToken = refreshToken;
		this.ipAddress = ipAddress;
		this.deviceLabel = deviceLabel;
		this.userAgent = userAgent;
		this.createdAt = Instant.now();
		this.expiresAt = expiresAt;
		this.revoked = false;
	}
}
