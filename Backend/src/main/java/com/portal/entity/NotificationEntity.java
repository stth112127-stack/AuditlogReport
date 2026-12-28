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
		name = "notifications",
		indexes = {
				@Index(name = "idx_notif_recipient", columnList = "recipientEmail"),
				@Index(name = "idx_notif_read", columnList = "isRead"),
				@Index(name = "idx_notif_created_at", columnList = "createdAt")
		}
)
@Getter @Setter @NoArgsConstructor
public class NotificationEntity {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private long id;

	@Column(nullable = false, length = 100)
	private String recipientEmail;

	// SECURITY_ALERT | ESCALATION_REPORT | REPORT_DECISION
	@Column(nullable = false, length = 30)
	private String category;

	@Column(nullable = false, length = 120)
	private String title;

	@Column(nullable = false, length = 300)
	private String message;

	@Column(length = 220)
	private String linkUrl;

	@Column(nullable = false)
	private boolean isRead = false;

	@Column(nullable = false)
	private Instant createdAt = Instant.now();

	public NotificationEntity(
			String recipientEmail,
			String category,
			String title,
			String message,
			String linkUrl) {
		this.recipientEmail = recipientEmail;
		this.category = category;
		this.title = title;
		this.message = message;
		this.linkUrl = linkUrl;
		this.isRead = false;
		this.createdAt = Instant.now();
	}
}
