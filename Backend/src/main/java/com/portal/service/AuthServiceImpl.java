package com.portal.service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.portal.dto.AuthResponseDto;
import com.portal.dto.LoginRequestDto;
import com.portal.dto.RegisterRequestDto;
import com.portal.dto.ResetPasswordRequestDto;
import com.portal.dto.VerifyTwoFactorRequestDto;
import com.portal.entity.Role;
import com.portal.entity.UserEntity;
import com.portal.entity.UserSessionEntity;
import com.portal.mapper.UserMapper;
import com.portal.repository.UserRepository;
import com.portal.repository.UserSessionRepository;
import com.portal.security.JwtUtil;
import com.portal.security.RequestInfoUtil;
import com.portal.security.TokenHashUtil;

import jakarta.servlet.http.HttpServletRequest;

@Service
public class AuthServiceImpl implements AuthService {

	private static final Duration REFRESH_TTL = Duration.ofDays(7);
	private static final Duration RESET_TOKEN_TTL = Duration.ofMinutes(10);
	private static final Duration OTP_TTL = Duration.ofMinutes(5);
	private static final int MAX_FAILED_ATTEMPTS = 5;
	private static final Duration LOCKOUT_DURATION = Duration.ofMinutes(1);
	private static final SecureRandom RANDOM = new SecureRandom();

	private final UserRepository userRepo;
	private final UserSessionRepository sessionRepo;
	private final PasswordEncoder passwordEncoder;
	private final AuthenticationManager authManager;
	private final JwtUtil jwtUtil;
	private final AuditLogService auditLogService;

	private record ResetTokenSession(String email, Instant expiresAt) {
	}

	private record TwoFactorChallenge(String email, String otp, Instant expiresAt) {
	}

	private record FailedLoginState(int attempts, Instant lockedUntil) {
	}

	private final Map<String, ResetTokenSession> resetTokens = new ConcurrentHashMap<>();
	private final Map<String, TwoFactorChallenge> twoFactorChallenges = new ConcurrentHashMap<>();
	private final Set<String> revokedTokens = ConcurrentHashMap.newKeySet();
	private final Map<String, FailedLoginState> failedLogins = new ConcurrentHashMap<>();

	public AuthServiceImpl(
			UserRepository userRepo,
			UserSessionRepository sessionRepo,
			PasswordEncoder passwordEncoder,
			AuthenticationManager authManager,
			JwtUtil jwtUtil,
			AuditLogService auditLogService) {
		this.userRepo = userRepo;
		this.sessionRepo = sessionRepo;
		this.passwordEncoder = passwordEncoder;
		this.authManager = authManager;
		this.jwtUtil = jwtUtil;
		this.auditLogService = auditLogService;
	}

	@Override
	public AuthResponseDto register(RegisterRequestDto request, HttpServletRequest httpRequest) {
		if (request.getUsername() == null || request.getUsername().isBlank()) {
			throw new IllegalArgumentException("Username is required.");
		}
		if (request.getEmail() == null || request.getEmail().isBlank()) {
			throw new IllegalArgumentException("Email is required.");
		}
		if (!isStrongPassword(request.getPassword())) {
			throw new IllegalArgumentException(
					"Password must be 8 characters with at least 3 types (uppercase, lowercase, number, special).");
		}

		String normalizedEmail = request.getEmail().trim().toLowerCase();
		if (userRepo.existsByEmail(normalizedEmail)) {
			throw new IllegalArgumentException("This email is already registered: " + normalizedEmail);
		}

		String roleName = (request.getRole() == null || request.getRole().isBlank()) ? "USER"
				: request.getRole().replace("ROLE_", "").trim().toUpperCase();

		Role assignedRole = Role.valueOf(roleName);

		UserEntity user = UserMapper.toUserEntity(
				request,
				normalizedEmail,
				passwordEncoder.encode(request.getPassword()),
				assignedRole);

		UserEntity savedUser = userRepo.save(user);
		auditLogService.log(
				savedUser.getEmail(),
				"REGISTER",
				"/api/auth/register",
				201,
				"New account created with role " + savedUser.getRole().name(),
				httpRequest
		);

		return issueTokensForEmail(savedUser.getEmail(), httpRequest);
	}

	@Override
	public AuthResponseDto login(LoginRequestDto request, HttpServletRequest httpRequest) {
		String normalizedEmail = (request.getEmail() != null) ? request.getEmail().trim().toLowerCase() : "";

		FailedLoginState state = failedLogins.get(normalizedEmail);
		if (state != null && state.lockedUntil() != null) {
			if (Instant.now().isBefore(state.lockedUntil())) {
				long secondsLeft = Math.max(1, Duration.between(Instant.now(), state.lockedUntil()).toSeconds());
				auditLogService.log(
						normalizedEmail,
						"LOGIN_LOCKED",
						"/api/auth/login",
						429,
						"Login blocked during lockout (" + secondsLeft + "s left)",
						httpRequest
				);
				throw new LockedException("Too many failed attempts. Please try again in " + secondsLeft + " seconds.");
			}
			failedLogins.remove(normalizedEmail);
		}

		try {
			authManager.authenticate(new UsernamePasswordAuthenticationToken(normalizedEmail, request.getPassword()));
		} catch (DisabledException ex) {
			auditLogService.log(normalizedEmail, "LOGIN_FAILED", "/api/auth/login", 403, "Account is disabled", httpRequest);
			throw ex;
		} catch (BadCredentialsException ex) {
			int nextAttempts = (state != null ? state.attempts() : 0) + 1;
			if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
				Instant lockedUntil = Instant.now().plus(LOCKOUT_DURATION);
				failedLogins.put(normalizedEmail, new FailedLoginState(nextAttempts, lockedUntil));
				auditLogService.log(
						normalizedEmail,
						"ACCOUNT_LOCKED",
						"/api/auth/login",
						429,
						"Locked for 60s after " + nextAttempts + " failed attempts",
						httpRequest
				);
				throw new LockedException("Too many failed attempts. Account locked for 60 seconds.");
			}
			failedLogins.put(normalizedEmail, new FailedLoginState(nextAttempts, null));
			auditLogService.log(
					normalizedEmail,
					"LOGIN_FAILED",
					"/api/auth/login",
					401,
					"Invalid credentials (attempt " + nextAttempts + "/" + MAX_FAILED_ATTEMPTS + ")",
					httpRequest
			);
			throw ex;
		}

		failedLogins.remove(normalizedEmail);

		UserEntity user = userRepo.findByEmail(normalizedEmail)
				.orElseThrow(() -> new IllegalArgumentException("Account not found."));

		if (user.isTwoFactorEnabled()) {
			String otp = String.format("%06d", RANDOM.nextInt(1_000_000));
			String challengeToken = UUID.randomUUID().toString();
			twoFactorChallenges.put(
					challengeToken,
					new TwoFactorChallenge(normalizedEmail, otp, Instant.now().plus(OTP_TTL))
			);
			System.out.println("[DEMO 2FA] OTP for " + normalizedEmail + ": " + otp);

			auditLogService.log(
					normalizedEmail,
					"LOGIN_2FA_SENT",
					"/api/auth/login",
					200,
					"Issued 6-digit OTP verification challenge",
					httpRequest
			);

			AuthResponseDto challenge = new AuthResponseDto();
			challenge.setRequiresTwoFactor(true);
			challenge.setChallengeToken(challengeToken);
			challenge.setDemoOtp(otp);
			challenge.setEmail(normalizedEmail);
			return challenge;
		}

		auditLogService.log(normalizedEmail, "LOGIN_SUCCESS", "/api/auth/login", 200, "Signed in successfully", httpRequest);
		return issueTokensForEmail(normalizedEmail, httpRequest);
	}

	@Override
	public AuthResponseDto verifyTwoFactor(VerifyTwoFactorRequestDto request, HttpServletRequest httpRequest) {
		String challengeToken = (request.getChallengeToken() != null) ? request.getChallengeToken().trim() : "";
		String otp = (request.getOtp() != null) ? request.getOtp().trim() : "";

		if (challengeToken.isEmpty() || otp.length() != 6) {
			throw new IllegalArgumentException("Please enter the 6-digit verification code.");
		}

		TwoFactorChallenge challenge = twoFactorChallenges.get(challengeToken);
		if (challenge == null || Instant.now().isAfter(challenge.expiresAt())) {
			twoFactorChallenges.remove(challengeToken);
			throw new IllegalArgumentException("Verification code has expired. Please sign in again.");
		}

		if (!challenge.otp().equals(otp)) {
			auditLogService.log(
					challenge.email(),
					"LOGIN_2FA_FAILED",
					"/api/auth/verify-2fa",
					401,
					"Invalid 6-digit OTP entered",
					httpRequest
			);
			throw new IllegalArgumentException("Invalid 6-digit verification code.");
		}

		twoFactorChallenges.remove(challengeToken);
		auditLogService.log(
				challenge.email(),
				"LOGIN_2FA_SUCCESS",
				"/api/auth/verify-2fa",
				200,
				"Signed in with 2FA OTP verification",
				httpRequest
		);
		return issueTokensForEmail(challenge.email(), httpRequest);
	}

	private record CreatedSession(long id, String rawToken) {
	}

	@Override
	public AuthResponseDto issueTokensForEmail(String email, HttpServletRequest httpRequest) {
		String normalizedEmail = email.trim().toLowerCase();
		UserEntity user = userRepo.findByEmail(normalizedEmail)
				.orElseThrow(() -> new IllegalArgumentException("Account not found for email: " + normalizedEmail));

		Role role = (user.getRole() != null) ? user.getRole() : Role.USER;
		CreatedSession session = createPersistentSession(user.getEmail(), httpRequest);
		String accessToken = jwtUtil.generateToken(user.getEmail(), role, session.id());
		return UserMapper.toAuthResponseDto(accessToken, session.rawToken(), user);
	}

	@Override
	public AuthResponseDto refreshAccessToken(String refreshToken, HttpServletRequest httpRequest) {
		if (refreshToken == null || refreshToken.isBlank()) {
			throw new IllegalArgumentException("Refresh token is required");
		}

		String tokenHash = TokenHashUtil.sha256(refreshToken);
		UserSessionEntity session = sessionRepo.findByRefreshToken(tokenHash)
				.orElseThrow(() -> new IllegalArgumentException("Invalid or expired refresh token"));

		if (session.isRevoked() || Instant.now().isAfter(session.getExpiresAt())) {
			throw new IllegalArgumentException("Session has been revoked or expired");
		}

		// Rotate old session token cleanly (skip noisy TOKEN_REFRESH audit logs in production)
		session.setRevoked(true);
		sessionRepo.save(session);

		return issueTokensForEmail(session.getUserEmail(), httpRequest);
	}

	@Override
	public void logout(String authHeader, String refreshToken, HttpServletRequest httpRequest) {
		String actor = "anonymous";
		if (refreshToken != null && !refreshToken.isBlank()) {
			String tokenHash = TokenHashUtil.sha256(refreshToken);
			var optSession = sessionRepo.findByRefreshToken(tokenHash);
			if (optSession.isPresent()) {
				UserSessionEntity session = optSession.get();
				session.setRevoked(true);
				sessionRepo.save(session);
				actor = session.getUserEmail();
			}
		}
		if (authHeader != null && authHeader.startsWith("Bearer ")) {
			String accessToken = authHeader.substring(7).trim();
			if (!accessToken.isEmpty()) {
				revokedTokens.add(accessToken);
				if ("anonymous".equals(actor) && jwtUtil.isTokenValid(accessToken)) {
					actor = jwtUtil.extractUsername(accessToken);
				}
			}
		}
		auditLogService.log(actor, "LOGOUT", "/api/auth/logout", 200, "Session revoked", httpRequest);
	}

	public boolean isAccessTokenRevoked(String token) {
		return revokedTokens.contains(token);
	}

	@Override
	public String requestPasswordReset(String email, HttpServletRequest httpRequest) {
		String normalizedEmail = (email != null) ? email.trim().toLowerCase() : "";
		if (normalizedEmail.isEmpty()) {
			throw new IllegalArgumentException("Email is required.");
		}
		if (!userRepo.existsByEmail(normalizedEmail)) {
			throw new IllegalArgumentException("No account found for email: " + normalizedEmail);
		}

		String token = UUID.randomUUID().toString();
		resetTokens.put(token, new ResetTokenSession(normalizedEmail, Instant.now().plus(RESET_TOKEN_TTL)));
		System.out.println("[DEMO] Password reset token for " + normalizedEmail + ": " + token);

		auditLogService.log(
				normalizedEmail,
				"PASSWORD_RESET_REQUESTED",
				"/api/auth/forgot-password",
				200,
				"Generated 10-minute reset token",
				httpRequest
		);
		return token;
	}

	@Override
	public void resetPassword(ResetPasswordRequestDto request, HttpServletRequest httpRequest) {
		String token = (request.getToken() != null) ? request.getToken().trim() : "";
		if (token.isEmpty()) {
			throw new IllegalArgumentException("Reset token is required.");
		}
		if (!isStrongPassword(request.getNewPassword())) {
			throw new IllegalArgumentException(
					"New password must be 8 characters with at least 3 types (uppercase, lowercase, number, special).");
		}

		ResetTokenSession session = resetTokens.remove(token);
		if (session == null || Instant.now().isAfter(session.expiresAt())) {
			throw new IllegalArgumentException("Invalid or expired reset token.");
		}

		UserEntity user = userRepo.findByEmail(session.email())
				.orElseThrow(() -> new IllegalArgumentException("Account not found."));

		user.setPassword(passwordEncoder.encode(request.getNewPassword()));
		userRepo.save(user);
		failedLogins.remove(session.email());

		auditLogService.log(
				session.email(),
				"PASSWORD_RESET_COMPLETED",
				"/api/auth/reset-password",
				200,
				"Password reset successfully via token",
				httpRequest
		);
	}

	private boolean isStrongPassword(String password) {
		if (password == null || password.length() != 8) {
			return false;
		}
		int met = 0;
		if (password.chars().anyMatch(Character::isUpperCase)) met++;
		if (password.chars().anyMatch(Character::isLowerCase)) met++;
		if (password.chars().anyMatch(Character::isDigit)) met++;
		if (password.chars().anyMatch(ch -> !Character.isLetterOrDigit(ch))) met++;
		return met >= 3;
	}

	private CreatedSession createPersistentSession(String email, HttpServletRequest httpRequest) {
		String rawToken = UUID.randomUUID().toString();
		String tokenHash = TokenHashUtil.sha256(rawToken);
		String ip = RequestInfoUtil.extractIp(httpRequest);
		String ua = RequestInfoUtil.extractUserAgent(httpRequest);
		String device = RequestInfoUtil.toFriendlyDevice(ua);
		Instant expiresAt = Instant.now().plus(REFRESH_TTL);

		// Option B: Replace any existing active session from the same device & IP
		// so repeated logins on the same browser keep only 1 clean row.
		var sameDeviceSessions = sessionRepo
				.findByUserEmailAndDeviceLabelAndIpAddressAndRevokedFalse(email, device, ip);
		if (!sameDeviceSessions.isEmpty()) {
			for (UserSessionEntity old : sameDeviceSessions) {
				old.setRevoked(true);
			}
			sessionRepo.saveAll(sameDeviceSessions);
		}

		UserSessionEntity saved = sessionRepo.save(
				new UserSessionEntity(email, tokenHash, ip, device, ua, expiresAt)
		);
		return new CreatedSession(saved.getId(), rawToken);
	}
}
