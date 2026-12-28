package com.portal.controller;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.portal.dto.UpdateRoleRequestDto;
import com.portal.dto.UpdateStatusRequestDto;
import com.portal.dto.UserSummaryDto;
import com.portal.entity.AuditLogEntity;
import com.portal.entity.Role;
import com.portal.entity.SecurityReportEntity;
import com.portal.entity.UserEntity;
import com.portal.entity.UserSessionEntity;
import com.portal.repository.SecurityReportRepository;
import com.portal.repository.UserRepository;
import com.portal.repository.UserSessionRepository;
import com.portal.response.APIResponse;
import com.portal.response.APIResponseBuilder;
import com.portal.service.AuditLogService;
import com.portal.service.NotificationService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/superadmin")
public class SuperAdminController {

	private final UserRepository userRepo;
	private final UserSessionRepository sessionRepo;
	private final SecurityReportRepository reportRepo;
	private final AuditLogService auditLogService;
	private final NotificationService notificationService;

	public SuperAdminController(
			UserRepository userRepo,
			UserSessionRepository sessionRepo,
			SecurityReportRepository reportRepo,
			AuditLogService auditLogService,
			NotificationService notificationService) {
		this.userRepo = userRepo;
		this.sessionRepo = sessionRepo;
		this.reportRepo = reportRepo;
		this.auditLogService = auditLogService;
		this.notificationService = notificationService;
	}

	@GetMapping("/sessions")
	public ResponseEntity<APIResponse<List<Map<String, Object>>>> allActiveSessions() {
		List<UserSessionEntity> sessions = sessionRepo
				.findByRevokedFalseAndExpiresAtAfterOrderByCreatedAtDesc(Instant.now());
		List<Map<String, Object>> result = sessions.stream().map(this::toSessionMap).toList();
		return ResponseEntity.ok(APIResponseBuilder.success(200, "All active sessions loaded", result));
	}

	@DeleteMapping("/sessions/{id}")
	public ResponseEntity<APIResponse<Map<String, String>>> revokeAnySession(
			Authentication auth,
			@PathVariable long id,
			HttpServletRequest httpRequest) {
		String actor = resolveEmail(auth);
		UserSessionEntity session = sessionRepo.findById(id)
				.orElseThrow(() -> new IllegalArgumentException("Session not found."));
		if (session.getUserEmail().equalsIgnoreCase(actor)) {
			throw new IllegalArgumentException("Use Sign out or My Profile to end your own session.");
		}
		session.setRevoked(true);
		sessionRepo.save(session);

		auditLogService.log(
				actor,
				"SESSION_REVOKED_ADMIN",
				session.getUserEmail(),
				200,
				"Force-logged out " + session.getDeviceLabel() + " (" + session.getIpAddress() + ")",
				httpRequest
		);
		return ResponseEntity.ok(APIResponseBuilder.success(200, "User session revoked.", Map.of("status", "revoked")));
	}

	@PutMapping("/users/{id}/2fa")
	public ResponseEntity<APIResponse<UserSummaryDto>> adminToggleUserTwoFactor(
			Authentication auth,
			@PathVariable long id,
			@RequestBody UpdateStatusRequestDto request,
			HttpServletRequest httpRequest) {
		String actor = resolveEmail(auth);
		UserEntity target = userRepo.findById(id)
				.orElseThrow(() -> new IllegalArgumentException("User not found."));

		target.setTwoFactorEnabled(request.isEnabled());
		UserEntity saved = userRepo.save(target);

		auditLogService.log(
				actor,
				request.isEnabled() ? "2FA_ENFORCED" : "2FA_RESET_ADMIN",
				target.getEmail(),
				200,
				request.isEnabled() ? "Required 2FA for account" : "Reset/disabled 2FA for account",
				httpRequest
		);
		return ResponseEntity.ok(APIResponseBuilder.success(
				200,
				request.isEnabled() ? "2FA enforced for " + target.getEmail() : "2FA disabled for " + target.getEmail(),
				UserSummaryDto.fromEntity(saved)
		));
	}

	@PutMapping("/users/{id}/role")
	public ResponseEntity<APIResponse<UserSummaryDto>> updateUserRole(
			Authentication auth,
			@PathVariable long id,
			@Valid @RequestBody UpdateRoleRequestDto request,
			HttpServletRequest httpRequest) {
		String actor = resolveEmail(auth);
		UserEntity target = userRepo.findById(id)
				.orElseThrow(() -> new IllegalArgumentException("User not found."));

		String roleName = (request.getRole() != null)
				? request.getRole().replace("ROLE_", "").trim().toUpperCase()
				: "";
		Role newRole = Role.valueOf(roleName);

		if (target.getEmail().equalsIgnoreCase(actor) && newRole != Role.SUPERADMIN) {
			throw new IllegalArgumentException("You cannot remove your own SUPERADMIN role.");
		}

		Role oldRole = target.getRole();
		target.setRole(newRole);
		UserEntity saved = userRepo.save(target);

		auditLogService.log(
				actor,
				"ROLE_UPDATED",
				target.getEmail(),
				200,
				"Changed role from " + oldRole.name() + " to " + newRole.name(),
				httpRequest
		);
		return ResponseEntity.ok(APIResponseBuilder.success(200, "Role updated.", UserSummaryDto.fromEntity(saved)));
	}

	@DeleteMapping("/users/{id}")
	public ResponseEntity<APIResponse<Map<String, Object>>> deleteUser(
			Authentication auth,
			@PathVariable long id,
			HttpServletRequest httpRequest) {
		String actor = resolveEmail(auth);
		UserEntity target = userRepo.findById(id)
				.orElseThrow(() -> new IllegalArgumentException("User not found."));

		if (target.getEmail().equalsIgnoreCase(actor)) {
			throw new IllegalArgumentException("You cannot delete your own account.");
		}

		String targetEmail = target.getEmail();
		userRepo.delete(target);

		auditLogService.log(actor, "USER_DELETED", targetEmail, 200, "Deleted user account", httpRequest);
		return ResponseEntity.ok(APIResponseBuilder.success(200, "User deleted.", Map.of("deletedEmail", targetEmail)));
	}

	@GetMapping("/reports")
	public ResponseEntity<APIResponse<Map<String, Object>>> allReports(
			@RequestParam(value = "status", defaultValue = "PENDING") String statusFilter,
			@RequestParam(value = "page", defaultValue = "0") int page,
			@RequestParam(value = "size", defaultValue = "10") int size) {
		int safePage = Math.max(0, page);
		int safeSize = Math.min(Math.max(size, 5), 50);
		Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"));

		String filter = statusFilter.trim().toUpperCase();
		Page<SecurityReportEntity> reportPage = "HISTORY".equals(filter)
				? reportRepo.findByStatusNotOrderByCreatedAtDesc("PENDING", pageable)
				: reportRepo.findByStatusOrderByCreatedAtDesc("PENDING", pageable);
		long pendingCount = reportRepo.countByStatus("PENDING");

		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("pendingCount", pendingCount);
		payload.put("page", reportPage.getNumber());
		payload.put("size", reportPage.getSize());
		payload.put("totalElements", reportPage.getTotalElements());
		payload.put("totalPages", reportPage.getTotalPages());
		payload.put("reports", reportPage.getContent());
		return ResponseEntity.ok(APIResponseBuilder.success(200, "Reports loaded", payload));
	}

	@PutMapping("/reports/{id}/resolve")
	public ResponseEntity<APIResponse<SecurityReportEntity>> resolveReport(
			Authentication auth,
			@PathVariable long id,
			@RequestBody Map<String, String> body,
			HttpServletRequest httpRequest) {
		String actor = resolveEmail(auth);
		SecurityReportEntity report = reportRepo.findById(id)
				.orElseThrow(() -> new IllegalArgumentException("Report not found."));

		if (!"PENDING".equals(report.getStatus())) {
			throw new IllegalArgumentException("This report has already been reviewed.");
		}

		String decision = body.getOrDefault("action", "RESOLVE").trim().toUpperCase();
		String detailMsg = "";

		if ("APPROVE".equals(decision)) {
			if ("ROLE_UPGRADE".equals(report.getType()) && report.getTargetUserId() != null) {
				UserEntity target = userRepo.findById(report.getTargetUserId())
						.orElseThrow(() -> new IllegalArgumentException("Target user no longer exists."));
				Role nextRole = Role.valueOf(
						report.getRequestedRole() != null ? report.getRequestedRole().toUpperCase() : "ADMIN"
				);
				target.setRole(nextRole);
				userRepo.save(target);
				detailMsg = "Approved role change to " + nextRole.name() + " for " + target.getEmail();
			} else if ("DELETE_USER".equals(report.getType()) && report.getTargetUserId() != null) {
				UserEntity target = userRepo.findById(report.getTargetUserId())
						.orElseThrow(() -> new IllegalArgumentException("Target user no longer exists."));
				if (target.getEmail().equalsIgnoreCase(actor)) {
					throw new IllegalArgumentException("You cannot approve deletion of your own account.");
				}
				String deletedEmail = target.getEmail();
				userRepo.delete(target);
				detailMsg = "Approved deletion of " + deletedEmail;
			} else {
				detailMsg = "Approved report #" + id;
			}
			report.setStatus("APPROVED");
		} else if ("REJECT".equals(decision)) {
			report.setStatus("REJECTED");
			detailMsg = "Rejected " + report.getType() + " #" + id;
		} else {
			report.setStatus("RESOLVED");
			detailMsg = "Resolved alert report #" + id;
		}

		report.setReviewedBy(actor);
		report.setReviewedAt(Instant.now());
		SecurityReportEntity saved = reportRepo.save(report);

		auditLogService.log(
				actor,
				"REPORT_" + saved.getStatus(),
				saved.getTargetEmail() != null ? saved.getTargetEmail() : saved.getType(),
				200,
				detailMsg,
				httpRequest
		);

		notificationService.notifyUser(
				saved.getReporterEmail(),
				"REPORT_DECISION",
				"Report " + saved.getStatus() + ": " + saved.getType().replace("_", " "),
				detailMsg + " (by " + actor + ")",
				"/admin/dashboard"
		);

		return ResponseEntity.ok(APIResponseBuilder.success(200, detailMsg, saved));
	}

	@GetMapping("/audit")
	public ResponseEntity<APIResponse<Map<String, Object>>> superAdminAudit(
			Authentication auth,
			@RequestParam(value = "q", required = false) String actorQuery,
			@RequestParam(value = "action", required = false) String actionFilter,
			@RequestParam(value = "from", required = false) String fromDate,
			@RequestParam(value = "to", required = false) String toDate,
			@RequestParam(value = "page", defaultValue = "0") int page,
			@RequestParam(value = "size", defaultValue = "10") int size) {
		ZoneId zone = ZoneId.systemDefault();
		Instant fromTime = parseStartOfDay(fromDate, zone);
		Instant toTime = parseEndOfDay(toDate, zone);

		if (fromTime != null && toTime != null && fromTime.isAfter(toTime)) {
			throw new IllegalArgumentException("'From' date cannot be after 'To' date.");
		}

		Page<AuditLogEntity> logPage = auditLogService.getFilteredLogs(
				actorQuery, actionFilter, fromTime, toTime, page, size);
		long deniedCount = auditLogService.countFilteredDenied(actorQuery, actionFilter, fromTime, toTime);
		long failedLoginCount = auditLogService.countFilteredFailedOrLocked(actorQuery, actionFilter, fromTime, toTime);
		List<String> actions = auditLogService.getDistinctActions();

		List<String> authorities = (auth == null || auth.getAuthorities() == null)
				? List.of()
				: auth.getAuthorities().stream().map(GrantedAuthority::getAuthority).toList();

		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("actor", resolveEmail(auth));
		payload.put("section", "superadmin-audit");
		payload.put("authorities", authorities);
		payload.put("totalEvents", logPage.getTotalElements());
		payload.put("deniedCount", deniedCount);
		payload.put("failedLoginCount", failedLoginCount);
		payload.put("actions", actions);
		payload.put("page", logPage.getNumber());
		payload.put("size", logPage.getSize());
		payload.put("totalElements", logPage.getTotalElements());
		payload.put("totalPages", logPage.getTotalPages());
		payload.put("logs", logPage.getContent());

		return ResponseEntity.ok(APIResponseBuilder.success(200, "SUPERADMIN access granted", payload));
	}

	private Map<String, Object> toSessionMap(UserSessionEntity s) {
		Map<String, Object> map = new LinkedHashMap<>();
		map.put("id", s.getId());
		map.put("userEmail", s.getUserEmail());
		map.put("ipAddress", s.getIpAddress() != null ? s.getIpAddress() : "unknown");
		map.put("deviceLabel", s.getDeviceLabel() != null ? s.getDeviceLabel() : "Unknown device");
		map.put("createdAt", s.getCreatedAt());
		map.put("expiresAt", s.getExpiresAt());
		return map;
	}

	private Instant parseStartOfDay(String dateStr, ZoneId zone) {
		if (dateStr == null || dateStr.isBlank()) {
			return null;
		}
		try {
			return LocalDate.parse(dateStr.trim()).atStartOfDay(zone).toInstant();
		} catch (DateTimeParseException ex) {
			throw new IllegalArgumentException("Invalid 'from' date format. Use YYYY-MM-DD.");
		}
	}

	private Instant parseEndOfDay(String dateStr, ZoneId zone) {
		if (dateStr == null || dateStr.isBlank()) {
			return null;
		}
		try {
			return LocalDate.parse(dateStr.trim()).plusDays(1).atStartOfDay(zone).toInstant().minusNanos(1);
		} catch (DateTimeParseException ex) {
			throw new IllegalArgumentException("Invalid 'to' date format. Use YYYY-MM-DD.");
		}
	}

	private String resolveEmail(Authentication auth) {
		return (auth != null && auth.getName() != null) ? auth.getName() : "anonymous";
	}
}
