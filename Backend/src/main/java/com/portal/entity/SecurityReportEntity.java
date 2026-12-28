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
		name = "security_reports",
		indexes = {
				@Index(name = "idx_report_status", columnList = "status"),
				@Index(name = "idx_report_created_at", columnList = "createdAt")
		}
)
@Getter @Setter @NoArgsConstructor
public class SecurityReportEntity {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private long id;

	// ALERT_REPORT | ROLE_UPGRADE | DELETE_USER
	@Column(nullable = false, length = 30)
	private String type;

	@Column(nullable = false, length = 100)
	private String reporterEmail;

	private Long alertId;

	private Long targetUserId;

	@Column(length = 100)
	private String targetEmail;

	@Column(length = 20)
	private String requestedRole;

	@Column(nullable = false, length = 300)
	private String note;

	// PENDING | APPROVED | REJECTED | RESOLVED
	@Column(nullable = false, length = 20)
	private String status = "PENDING";

	@Column(length = 100)
	private String reviewedBy;

	@Column(nullable = false)
	private Instant createdAt = Instant.now();

	private Instant reviewedAt;
}
