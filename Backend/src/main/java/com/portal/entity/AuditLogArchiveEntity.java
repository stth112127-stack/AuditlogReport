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
		name = "audit_logs_archive",
		indexes = {
				@Index(name = "idx_archive_created_at", columnList = "createdAt"),
				@Index(name = "idx_archive_actor_email", columnList = "actorEmail")
		}
)
@Getter @Setter @NoArgsConstructor
public class AuditLogArchiveEntity {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private long id;

	@Column(nullable = false)
	private long originalAuditId;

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

	@Column(nullable = false)
	private Instant archivedAt;

	public static AuditLogArchiveEntity fromAuditLog(AuditLogEntity log) {
		AuditLogArchiveEntity archive = new AuditLogArchiveEntity();
		archive.setOriginalAuditId(log.getId());
		archive.setActorEmail(log.getActorEmail());
		archive.setAction(log.getAction());
		archive.setTarget(log.getTarget());
		archive.setStatusCode(log.getStatusCode());
		archive.setDetails(log.getDetails());
		archive.setIpAddress(log.getIpAddress());
		archive.setUserAgent(log.getUserAgent());
		archive.setCreatedAt(log.getCreatedAt());
		archive.setArchivedAt(Instant.now());
		return archive;
	}
}
