package com.portal.controller;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.portal.dto.ChangePasswordRequestDto;
import com.portal.dto.UpdateProfileRequestDto;
import com.portal.dto.UpdateStatusRequestDto;
import com.portal.dto.UserSummaryDto;
import com.portal.entity.UserEntity;
import com.portal.entity.UserSessionEntity;
import com.portal.repository.UserRepository;
import com.portal.repository.UserSessionRepository;
import com.portal.response.APIResponse;
import com.portal.response.APIResponseBuilder;
import com.portal.service.AuditLogService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/user")
public class UserController {

	private final UserRepository userRepo;
	private final UserSessionRepository sessionRepo;
	private final PasswordEncoder passwordEncoder;
	private final AuditLogService auditLogService;

	public UserController(
			UserRepository userRepo,
			UserSessionRepository sessionRepo,
			PasswordEncoder passwordEncoder,
			AuditLogService auditLogService) {
		this.userRepo = userRepo;
		this.sessionRepo = sessionRepo;
		this.passwordEncoder = passwordEncoder;
		this.auditLogService = auditLogService;
	}

	@GetMapping("/me")
	public ResponseEntity<APIResponse<Map<String, Object>>> userMe(Authentication auth) {
		String email = resolveEmail(auth);
		UserEntity user = userRepo.findByEmail(email)
				.orElseThrow(() -> new IllegalArgumentException("User not found."));

		List<String> authorities = (auth == null || auth.getAuthorities() == null)
				? List.of()
				: auth.getAuthorities().stream().map(GrantedAuthority::getAuthority).toList();

		Map<String, Object> payload = Map.of(
				"id", user.getId(),
				"email", user.getEmail(),
				"username", user.getUsername(),
				"role", user.getRole().name(),
				"enabled", user.isEnabled(),
				"twoFactorEnabled", user.isTwoFactorEnabled(),
				"authorities", authorities
		);

		return ResponseEntity.ok(APIResponseBuilder.success(200, "USER access granted", payload));
	}

	@PutMapping("/profile")
	public ResponseEntity<APIResponse<UserSummaryDto>> updateProfile(
			Authentication auth,
			@Valid @RequestBody UpdateProfileRequestDto request,
			HttpServletRequest httpRequest) {
		String email = resolveEmail(auth);
		String newName = (request.getUsername() != null) ? request.getUsername().trim() : "";
		if (newName.length() < 2 || newName.length() > 50) {
			throw new IllegalArgumentException("Display name must be between 2 and 50 characters.");
		}

		UserEntity user = userRepo.findByEmail(email)
				.orElseThrow(() -> new IllegalArgumentException("User not found."));
		user.setUsername(newName);
		UserEntity saved = userRepo.save(user);

		auditLogService.log(email, "PROFILE_UPDATED", "/api/user/profile", 200, "Updated display name to " + newName, httpRequest);
		return ResponseEntity.ok(APIResponseBuilder.success(200, "Profile updated successfully.", UserSummaryDto.fromEntity(saved)));
	}

	@PutMapping("/password")
	public ResponseEntity<APIResponse<Map<String, String>>> changePassword(
			Authentication auth,
			@Valid @RequestBody ChangePasswordRequestDto request,
			HttpServletRequest httpRequest) {
		String email = resolveEmail(auth);
		if (request.getCurrentPassword() == null || request.getCurrentPassword().isEmpty()) {
			throw new IllegalArgumentException("Current password is required.");
		}
		String newPw = request.getNewPassword();
		int met = 0;
		if (newPw != null) {
			if (newPw.chars().anyMatch(Character::isUpperCase)) met++;
			if (newPw.chars().anyMatch(Character::isLowerCase)) met++;
			if (newPw.chars().anyMatch(Character::isDigit)) met++;
			if (newPw.chars().anyMatch(ch -> !Character.isLetterOrDigit(ch))) met++;
		}
		boolean acceptable = newPw != null && newPw.length() == 8 && met >= 3;
		if (!acceptable) {
			throw new IllegalArgumentException(
					"New password must be 8 characters with at least 3 types (uppercase, lowercase, number, special).");
		}

		UserEntity user = userRepo.findByEmail(email)
				.orElseThrow(() -> new IllegalArgumentException("User not found."));

		if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
			throw new IllegalArgumentException("Current password is incorrect.");
		}

		user.setPassword(passwordEncoder.encode(request.getNewPassword()));
		userRepo.save(user);

		auditLogService.log(email, "PASSWORD_CHANGED", "/api/user/password", 200, "Changed account password", httpRequest);
		return ResponseEntity.ok(APIResponseBuilder.success(200, "Password changed successfully.", Map.of("status", "updated")));
	}

	@PutMapping("/2fa")
	public ResponseEntity<APIResponse<Map<String, Object>>> toggleTwoFactor(
			Authentication auth,
			@RequestBody UpdateStatusRequestDto request,
			HttpServletRequest httpRequest) {
		String email = resolveEmail(auth);
		UserEntity user = userRepo.findByEmail(email)
				.orElseThrow(() -> new IllegalArgumentException("User not found."));

		if (!request.isEnabled()) {
			String curPw = request.getCurrentPassword();
			if (curPw == null || curPw.isEmpty()) {
				throw new IllegalArgumentException("Current password is required to disable 2FA.");
			}
			if (!passwordEncoder.matches(curPw, user.getPassword())) {
				throw new IllegalArgumentException("Current password is incorrect.");
			}
		}

		user.setTwoFactorEnabled(request.isEnabled());
		userRepo.save(user);

		auditLogService.log(
				email,
				request.isEnabled() ? "2FA_ENABLED" : "2FA_DISABLED",
				"/api/user/2fa",
				200,
				request.isEnabled() ? "Enabled 6-digit OTP 2FA" : "Disabled 2FA (password verified)",
				httpRequest
		);
		return ResponseEntity.ok(APIResponseBuilder.success(
				200,
				request.isEnabled() ? "Two-Factor Authentication enabled." : "Two-Factor Authentication disabled.",
				Map.of("twoFactorEnabled", user.isTwoFactorEnabled())
		));
	}

	@GetMapping("/sessions")
	public ResponseEntity<APIResponse<List<Map<String, Object>>>> mySessions(Authentication auth) {
		String email = resolveEmail(auth);
		List<UserSessionEntity> sessions = sessionRepo
				.findByUserEmailAndRevokedFalseAndExpiresAtAfterOrderByCreatedAtDesc(email, Instant.now());
		List<Map<String, Object>> result = sessions.stream().map(this::toSessionMap).toList();
		return ResponseEntity.ok(APIResponseBuilder.success(200, "Active sessions loaded", result));
	}

	@DeleteMapping("/sessions/{id}")
	public ResponseEntity<APIResponse<Map<String, String>>> revokeMySession(
			Authentication auth,
			@PathVariable long id,
			HttpServletRequest httpRequest) {
		String email = resolveEmail(auth);
		UserSessionEntity session = sessionRepo.findById(id)
				.orElseThrow(() -> new IllegalArgumentException("Session not found."));
		if (!session.getUserEmail().equalsIgnoreCase(email)) {
			throw new IllegalArgumentException("You can only revoke your own sessions.");
		}
		session.setRevoked(true);
		sessionRepo.save(session);

		auditLogService.log(email, "SESSION_REVOKED", session.getDeviceLabel(), 200, "Revoked own device session #" + id, httpRequest);
		return ResponseEntity.ok(APIResponseBuilder.success(200, "Device session revoked.", Map.of("status", "revoked")));
	}

	@PostMapping("/sessions/revoke-all")
	public ResponseEntity<APIResponse<Map<String, Object>>> revokeAllMySessions(
			Authentication auth,
			HttpServletRequest httpRequest) {
		String email = resolveEmail(auth);
		List<UserSessionEntity> sessions = sessionRepo
				.findByUserEmailAndRevokedFalseAndExpiresAtAfterOrderByCreatedAtDesc(email, Instant.now());
		for (UserSessionEntity s : sessions) {
			s.setRevoked(true);
		}
		sessionRepo.saveAll(sessions);

		auditLogService.log(email, "SESSION_REVOKED_ALL", "/api/user/sessions/revoke-all", 200,
				"Revoked " + sessions.size() + " active device sessions", httpRequest);
		return ResponseEntity.ok(APIResponseBuilder.success(200, "All device sessions logged out.", Map.of("count", sessions.size())));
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

	private String resolveEmail(Authentication auth) {
		return (auth != null && auth.getName() != null) ? auth.getName() : "anonymous";
	}
}
