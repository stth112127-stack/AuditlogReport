package com.portal.entity;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
		name = "audit_logs",
		indexes = {
				@Index(name = "idx_audit_created_at", columnList = "createdAt"),
				@Index(name = "idx_audit_actor_email", columnList = "actorEmail"),
				@Index(name = "idx_audit_action", columnList = "action"),
				@Index(name = "idx_audit_status_code", columnList = "statusCode")
		}
)
@Getter @Setter @NoArgsConstructor
public class AuditLogEntity {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private long id;

	@Column(nullable = false, length = 100)
	private String actorEmail;

	@Column(nullable = false, length = 40)
	private String action;

	@Column(length = 120)
	private String target;

	@Column(nullable = false)
	private int statusCode;

	@Column(length = 255)
	private String details;

	@Column(length = 64)
	private String ipAddress;

	@Column(length = 120)
	private String userAgent;

	@Column(nullable = false)
	private Instant createdAt;

	public AuditLogEntity(String actorEmail, String action, String target, int statusCode, String details) {
		this(actorEmail, action, target, statusCode, details, null, null);
	}

	public AuditLogEntity(
			String actorEmail,
			String action,
			String target,
			int statusCode,
			String details,
			String ipAddress,
			String userAgent) {
		this.actorEmail = actorEmail;
		this.action = action;
		this.target = target;
		this.statusCode = statusCode;
		this.details = details;
		this.ipAddress = ipAddress;
		this.userAgent = userAgent;
		this.createdAt = Instant.now();
	}
}
