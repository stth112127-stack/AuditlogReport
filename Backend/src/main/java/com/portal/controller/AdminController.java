package com.portal.controller;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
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
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.portal.dto.CreateReportRequestDto;
import com.portal.dto.UpdateStatusRequestDto;
import com.portal.dto.UserSummaryDto;
import com.portal.entity.AuditLogEntity;
import com.portal.entity.Role;
import com.portal.entity.SecurityReportEntity;
import com.portal.entity.UserEntity;
import com.portal.repository.SecurityReportRepository;
import com.portal.repository.UserRepository;
import com.portal.response.APIResponse;
import com.portal.response.APIResponseBuilder;
import com.portal.service.AuditLogService;
import com.portal.service.NotificationService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

	private final UserRepository userRepo;
	private final SecurityReportRepository reportRepo;
	private final AuditLogService auditLogService;
	private final NotificationService notificationService;

	public AdminController(
			UserRepository userRepo,
			SecurityReportRepository reportRepo,
			AuditLogService auditLogService,
			NotificationService notificationService) {
		this.userRepo = userRepo;
		this.reportRepo = reportRepo;
		this.auditLogService = auditLogService;
		this.notificationService = notificationService;
	}

	@GetMapping("/dashboard")
	public ResponseEntity<APIResponse<Map<String, Object>>> adminDashboard(
			Authentication auth,
			@RequestParam(value = "q", required = false) String query,
			@RequestParam(value = "role", required = false) String roleFilter,
			@RequestParam(value = "page", defaultValue = "0") int page,
			@RequestParam(value = "size", defaultValue = "5") int size) {
		long totalUsers = userRepo.count();
		long activeUsers = userRepo.countByEnabledTrue();
		long adminCount = userRepo.countByRole(Role.ADMIN);
		long superAdminCount = userRepo.countByRole(Role.SUPERADMIN);

		String safeQuery = (query != null) ? query.trim() : "";
		Role parsedRole = null;
		if (roleFilter != null && !roleFilter.isBlank() && !"ALL".equalsIgnoreCase(roleFilter.trim())) {
			try {
				parsedRole = Role.valueOf(roleFilter.trim().toUpperCase());
			} catch (IllegalArgumentException ex) {
				throw new IllegalArgumentException("Invalid role filter: " + roleFilter);
			}
		}

		int safePage = Math.max(0, page);
		int safeSize = Math.min(Math.max(size, 5), 50);
		Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.ASC, "id"));
		Page<UserEntity> userPage = userRepo.findFilteredUsers(safeQuery, parsedRole, pageable);

		List<String> authorities = (auth == null || auth.getAuthorities() == null)
				? List.of()
				: auth.getAuthorities().stream().map(GrantedAuthority::getAuthority).toList();

		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("actor", resolveEmail(auth));
		payload.put("section", "admin-dashboard");
		payload.put("authorities", authorities);
		payload.put("totalUsers", totalUsers);
		payload.put("activeUsers", activeUsers);
		payload.put("adminCount", adminCount);
		payload.put("superAdminCount", superAdminCount);
		payload.put("page", userPage.getNumber());
		payload.put("size", userPage.getSize());
		payload.put("totalElements", userPage.getTotalElements());
		payload.put("totalPages", userPage.getTotalPages());
		payload.put("users", userPage.getContent().stream().map(UserSummaryDto::fromEntity).toList());

		return ResponseEntity.ok(APIResponseBuilder.success(200, "ADMIN access granted", payload));
	}

	@GetMapping("/analytics")
	public ResponseEntity<APIResponse<Map<String, Object>>> securityAnalytics() {
		ZoneId zone = ZoneId.systemDefault();
		LocalDate today = LocalDate.now(zone);
		Instant sevenDaysAgo = today.minusDays(6).atStartOfDay(zone).toInstant();
		List<AuditLogEntity> recentLogs = auditLogService.getLogsSince(sevenDaysAgo);
		DateTimeFormatter labelFmt = DateTimeFormatter.ofPattern("MMM d");

		List<Map<String, Object>> daily = new ArrayList<>();
		for (int i = 6; i >= 0; i--) {
			LocalDate day = today.minusDays(i);
			Instant start = day.atStartOfDay(zone).toInstant();
			Instant end = day.plusDays(1).atStartOfDay(zone).toInstant();

			long success = recentLogs.stream()
					.filter(l -> !l.getCreatedAt().isBefore(start) && l.getCreatedAt().isBefore(end))
					.filter(l -> "LOGIN_SUCCESS".equals(l.getAction()) || "LOGIN_2FA_SUCCESS".equals(l.getAction()))
					.count();
			long failed = recentLogs.stream()
					.filter(l -> !l.getCreatedAt().isBefore(start) && l.getCreatedAt().isBefore(end))
					.filter(l -> l.getAction().startsWith("LOGIN_FAILED") || l.getAction().contains("LOCKED"))
					.count();
			long denied = recentLogs.stream()
					.filter(l -> !l.getCreatedAt().isBefore(start) && l.getCreatedAt().isBefore(end))
					.filter(l -> l.getStatusCode() == 403)
					.count();

			Map<String, Object> point = new LinkedHashMap<>();
			point.put("date", day.toString());
			point.put("label", day.format(labelFmt));
			point.put("success", success);
			point.put("failed", failed);
			point.put("denied", denied);
			daily.add(point);
		}

		Map<String, Long> roles = new LinkedHashMap<>();
		roles.put("USER", userRepo.countByRole(Role.USER));
		roles.put("ADMIN", userRepo.countByRole(Role.ADMIN));
		roles.put("SUPERADMIN", userRepo.countByRole(Role.SUPERADMIN));

		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("daily", daily);
		payload.put("roles", roles);

		return ResponseEntity.ok(APIResponseBuilder.success(200, "Analytics loaded", payload));
	}

	@PutMapping("/users/{id}/status")
	public ResponseEntity<APIResponse<UserSummaryDto>> adminUpdateUserStatus(
			Authentication auth,
			@PathVariable long id,
			@RequestBody UpdateStatusRequestDto request,
			HttpServletRequest httpRequest) {
		String actor = resolveEmail(auth);
		UserEntity target = userRepo.findById(id)
				.orElseThrow(() -> new IllegalArgumentException("User not found."));

		boolean isSuperAdmin = auth.getAuthorities().stream()
				.anyMatch(a -> "ROLE_SUPERADMIN".equals(a.getAuthority()));

		if (!isSuperAdmin && target.getRole() != Role.USER) {
			throw new IllegalArgumentException("ADMIN can only enable or disable USER accounts.");
		}
		if (target.getEmail().equalsIgnoreCase(actor) && !request.isEnabled()) {
			throw new IllegalArgumentException("You cannot disable your own account.");
		}

		target.setEnabled(request.isEnabled());
		UserEntity saved = userRepo.save(target);

		auditLogService.log(
				actor,
				"STATUS_UPDATED",
				target.getEmail(),
				200,
				request.isEnabled() ? "Enabled account" : "Disabled account",
				httpRequest
		);
		return ResponseEntity.ok(APIResponseBuilder.success(
				200,
				request.isEnabled() ? "Account enabled." : "Account disabled.",
				UserSummaryDto.fromEntity(saved)
		));
	}

	@PostMapping("/reports")
	public ResponseEntity<APIResponse<SecurityReportEntity>> createReport(
			Authentication auth,
			@Valid @RequestBody CreateReportRequestDto request,
			HttpServletRequest httpRequest) {
		String actor = resolveEmail(auth);
		String type = (request.getType() != null) ? request.getType().trim().toUpperCase() : "ALERT_REPORT";
		if (!List.of("ALERT_REPORT", "ROLE_UPGRADE", "DELETE_USER").contains(type)) {
			throw new IllegalArgumentException("Invalid report type: " + type);
		}
		String note = (request.getNote() != null) ? request.getNote().trim() : "";
		if (note.length() < 4 || note.length() > 300) {
			throw new IllegalArgumentException("Please enter a short note (4 to 300 characters).");
		}
		if (request.getTargetEmail() != null && request.getTargetEmail().equalsIgnoreCase(actor)) {
			throw new IllegalArgumentException("You cannot report or submit a request for your own account.");
		}
		if (request.getAlertId() != null
				&& reportRepo.existsByAlertIdAndStatus(request.getAlertId(), "PENDING")) {
			throw new IllegalArgumentException("This alert is already reported and pending review.");
		}
		if (request.getTargetUserId() != null
				&& reportRepo.existsByTargetUserIdAndStatus(request.getTargetUserId(), "PENDING")) {
			throw new IllegalArgumentException("A pending request already exists for this user.");
		}

		SecurityReportEntity report = new SecurityReportEntity();
		report.setType(type);
		report.setReporterEmail(actor);
		report.setAlertId(request.getAlertId());
		report.setTargetUserId(request.getTargetUserId());
		report.setTargetEmail(request.getTargetEmail());
		report.setRequestedRole(request.getRequestedRole());
		report.setNote(note);
		report.setStatus("PENDING");
		report.setCreatedAt(Instant.now());

		SecurityReportEntity saved = reportRepo.save(report);
		auditLogService.log(
				actor,
				"REPORT_CREATED",
				request.getTargetEmail() != null ? request.getTargetEmail() : type,
				201,
				type + ": " + note,
				httpRequest
		);

		String title = "ADMIN Report: " + type.replace("_", " ");
		String msg = actor + " reported " + (saved.getTargetEmail() != null ? saved.getTargetEmail() : "") + " — " + note;
		notificationService.notifyByRoles(
				List.of(Role.SUPERADMIN),
				"ESCALATION_REPORT",
				title,
				msg,
				"/superadmin/audit"
		);

		return ResponseEntity.status(201)
				.body(APIResponseBuilder.success(201, "Report submitted to SUPERADMIN.", saved));
	}

	@GetMapping("/reports/mine")
	public ResponseEntity<APIResponse<List<SecurityReportEntity>>> myReports(Authentication auth) {
		String actor = resolveEmail(auth);
		List<SecurityReportEntity> reports = reportRepo.findByReporterEmailOrderByCreatedAtDesc(actor);
		return ResponseEntity.ok(APIResponseBuilder.success(200, "Your reports loaded", reports));
	}

	private String resolveEmail(Authentication auth) {
		return (auth != null && auth.getName() != null) ? auth.getName() : "anonymous";
	}
}
