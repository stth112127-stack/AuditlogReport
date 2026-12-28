package com.portal.service;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.portal.entity.AuditLogArchiveEntity;
import com.portal.entity.AuditLogEntity;
import com.portal.repository.AuditLogArchiveRepository;
import com.portal.repository.AuditLogRepository;
import com.portal.repository.UserSessionRepository;

@Service
public class SessionCleanupService {

	private static final Duration AUDIT_RETENTION = Duration.ofDays(90);

	private final UserSessionRepository sessionRepo;
	private final AuditLogRepository auditRepo;
	private final AuditLogArchiveRepository archiveRepo;

	public SessionCleanupService(
			UserSessionRepository sessionRepo,
			AuditLogRepository auditRepo,
			AuditLogArchiveRepository archiveRepo) {
		this.sessionRepo = sessionRepo;
		this.auditRepo = auditRepo;
		this.archiveRepo = archiveRepo;
	}

	// Runs every 1 hour to remove revoked or expired session rows from MySQL
	@Scheduled(fixedRate = 60 * 60 * 1000)
	public void cleanupStaleSessions() {
		long deleted = sessionRepo.deleteByRevokedTrueOrExpiresAtBefore(Instant.now());
		if (deleted > 0) {
			System.out.println("[SESSION CLEANUP] Deleted " + deleted + " expired/revoked session(s).");
		}
	}

	// Runs once every 24 hours: archives logs older than 90 days into
	// audit_logs_archive BEFORE deleting from audit_logs so no history is lost.
	@Scheduled(fixedRate = 24 * 60 * 60 * 1000)
	@Transactional
	public void cleanupOldAuditLogs() {
		Instant cutoff = Instant.now().minus(AUDIT_RETENTION);
		List<AuditLogEntity> oldLogs = auditRepo.findByCreatedAtBefore(cutoff);
		if (oldLogs.isEmpty()) {
			return;
		}

		List<AuditLogArchiveEntity> archived = oldLogs.stream()
				.map(AuditLogArchiveEntity::fromAuditLog)
				.toList();
		archiveRepo.saveAll(archived);
		auditRepo.deleteAll(oldLogs);

		System.out.println("[AUDIT ARCHIVE] Archived and removed " + oldLogs.size() + " log(s) older than 90 days.");
	}
}
