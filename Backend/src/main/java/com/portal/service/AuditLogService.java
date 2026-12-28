package com.portal.service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import com.portal.entity.AuditLogEntity;
import com.portal.entity.Role;
import com.portal.repository.AuditLogRepository;
import com.portal.security.RequestInfoUtil;

import jakarta.servlet.http.HttpServletRequest;

@Service
public class AuditLogService {

	private final AuditLogRepository auditRepo;
	private final NotificationService notificationService;

	public AuditLogService(AuditLogRepository auditRepo, NotificationService notificationService) {
		this.auditRepo = auditRepo;
		this.notificationService = notificationService;
	}

	public void log(String actorEmail, String action, String target, int statusCode, String details) {
		String actor = (actorEmail != null && !actorEmail.isBlank()) ? actorEmail : "anonymous";
		auditRepo.save(new AuditLogEntity(actor, action, target, statusCode, details, null, null));
		dispatchSecurityAlertIfNeeded(actor, action, target, statusCode, details, null, null);
	}

	public void log(
			String actorEmail,
			String action,
			String target,
			int statusCode,
			String details,
			HttpServletRequest request) {
		String actor = (actorEmail != null && !actorEmail.isBlank()) ? actorEmail : "anonymous";
		String ip = RequestInfoUtil.extractIp(request);
		String ua = RequestInfoUtil.toFriendlyDevice(RequestInfoUtil.extractUserAgent(request));
		auditRepo.save(new AuditLogEntity(actor, action, target, statusCode, details, ip, ua));
		dispatchSecurityAlertIfNeeded(actor, action, target, statusCode, details, ip, ua);
	}

	private void dispatchSecurityAlertIfNeeded(
			String actor,
			String action,
			String target,
			int statusCode,
			String details,
			String ip,
			String device) {
		if (statusCode != 403 && statusCode != 429) {
			return;
		}

		Role actorRole = notificationService.findUserRole(actor);
		String roleLabel = (actorRole != null) ? actorRole.name() : "GUEST";

		// Routing matrix:
		// - USER / unknown -> all ADMIN + all SUPERADMIN (excluding actor)
		// - ADMIN          -> SUPERADMIN only (never self or other ADMINs)
		// - SUPERADMIN     -> other SUPERADMINs only (never self)
		List<Role> targetRoles = (actorRole == Role.ADMIN || actorRole == Role.SUPERADMIN)
				? List.of(Role.SUPERADMIN)
				: List.of(Role.ADMIN, Role.SUPERADMIN);

		String friendlyTarget = toFriendlyArea(target);
		String title = (statusCode == 403)
				? "[" + roleLabel + "] " + actor + " tried to access " + friendlyTarget
				: "[" + roleLabel + "] " + actor + " locked after failed logins";

		String statusLabel = (statusCode == 403)
				? "Blocked (403 Forbidden)"
				: "Account locked (429 Too Many Requests)";
		String extra = (device != null ? " · " + device : "") + (ip != null ? " (" + ip + ")" : "");
		String msg = statusLabel + " — " + (details != null ? details : action) + extra;

		String encodedActor = URLEncoder.encode(actor, StandardCharsets.UTF_8);
		String encodedAction = URLEncoder.encode(action, StandardCharsets.UTF_8);
		String link = "/superadmin/audit?q=" + encodedActor + "&action=" + encodedAction;

		notificationService.notifyByRoles(
				targetRoles,
				"SECURITY_ALERT",
				title,
				msg,
				link,
				actor
		);
	}

	private String toFriendlyArea(String target) {
		if (target == null || target.isBlank()) return "restricted area";
		if (target.contains("/superadmin/audit")) return "Audit Logs";
		if (target.contains("/superadmin/reports")) return "Escalation Reports";
		if (target.contains("/superadmin/sessions")) return "All Active Sessions";
		if (target.contains("/superadmin")) return "SuperAdmin Controls";
		if (target.contains("/admin/dashboard")) return "Admin Dashboard";
		if (target.contains("/admin")) return "Admin Area";
		return target;
	}

	public List<AuditLogEntity> getLogsSince(Instant since) {
		return auditRepo.findByCreatedAtAfterOrderByCreatedAtDesc(since);
	}

	public Page<AuditLogEntity> getFilteredLogs(
			String actor,
			String action,
			Instant fromTime,
			Instant toTime,
			int page,
			int size) {
		int safePage = Math.max(0, page);
		int safeSize = Math.min(Math.max(size, 5), 100);
		Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"));
		return auditRepo.findFilteredLogs(normalize(actor), normalizeAction(action), fromTime, toTime, pageable);
	}

	public long countFilteredDenied(String actor, String action, Instant fromTime, Instant toTime) {
		return auditRepo.countFilteredByStatus(normalize(actor), normalizeAction(action), fromTime, toTime, 403);
	}

	public long countFilteredFailedOrLocked(String actor, String action, Instant fromTime, Instant toTime) {
		return auditRepo.countFilteredFailedOrLocked(normalize(actor), normalizeAction(action), fromTime, toTime);
	}

	public List<String> getDistinctActions() {
		return auditRepo.findDistinctActions();
	}

	private String normalize(String value) {
		return (value != null) ? value.trim() : "";
	}

	private String normalizeAction(String action) {
		String trimmed = normalize(action).toUpperCase();
		return "ALL".equals(trimmed) ? "" : trimmed;
	}
}
