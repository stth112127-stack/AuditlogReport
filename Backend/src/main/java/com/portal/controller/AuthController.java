package com.portal.controller;

import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.portal.dto.AuthResponseDto;
import com.portal.dto.ForgotPasswordRequestDto;
import com.portal.dto.LoginRequestDto;
import com.portal.dto.RegisterRequestDto;
import com.portal.dto.ResetPasswordRequestDto;
import com.portal.dto.VerifyTwoFactorRequestDto;
import com.portal.response.APIResponse;
import com.portal.response.APIResponseBuilder;
import com.portal.service.AuthService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

	private final AuthService authService;

	@Value("${app.cookie.secure:false}")
	private boolean cookieSecure;

	public AuthController(AuthService authService) {
		this.authService = authService;
	}

	private ResponseCookie createRefreshCookie(String refreshToken, long maxAgeSeconds) {
		return ResponseCookie.from("refreshToken", refreshToken)
				.httpOnly(true)
				.secure(cookieSecure)
				.path("/api/auth")
				.maxAge(maxAgeSeconds)
				.sameSite("Lax")
				.build();
	}

	@PostMapping("/register")
	public ResponseEntity<APIResponse<AuthResponseDto>> register(
			@Valid @RequestBody RegisterRequestDto request,
			HttpServletRequest httpRequest) {
		AuthResponseDto created = authService.register(request, httpRequest);

		ResponseCookie cookie = createRefreshCookie(created.getRefreshToken(), 7 * 24 * 60 * 60);
		created.setRefreshToken(null);

		return ResponseEntity
				.status(HttpStatus.CREATED)
				.header(HttpHeaders.SET_COOKIE, cookie.toString())
				.body(APIResponseBuilder.success(201, "Register successfully", created));
	}

	@PostMapping("/login")
	public ResponseEntity<APIResponse<AuthResponseDto>> login(
			@Valid @RequestBody LoginRequestDto request,
			HttpServletRequest httpRequest) {
		AuthResponseDto tokens = authService.login(request, httpRequest);

		if (tokens.isRequiresTwoFactor()) {
			return ResponseEntity.ok(APIResponseBuilder.success(200, "2FA verification required", tokens));
		}

		ResponseCookie cookie = createRefreshCookie(tokens.getRefreshToken(), 7 * 24 * 60 * 60);
		tokens.setRefreshToken(null);

		return ResponseEntity.ok()
				.header(HttpHeaders.SET_COOKIE, cookie.toString())
				.body(APIResponseBuilder.success(200, "Login successfully", tokens));
	}

	@PostMapping("/verify-2fa")
	public ResponseEntity<APIResponse<AuthResponseDto>> verifyTwoFactor(
			@Valid @RequestBody VerifyTwoFactorRequestDto request,
			HttpServletRequest httpRequest) {
		AuthResponseDto tokens = authService.verifyTwoFactor(request, httpRequest);

		ResponseCookie cookie = createRefreshCookie(tokens.getRefreshToken(), 7 * 24 * 60 * 60);
		tokens.setRefreshToken(null);

		return ResponseEntity.ok()
				.header(HttpHeaders.SET_COOKIE, cookie.toString())
				.body(APIResponseBuilder.success(200, "2FA verified. Login successfully", tokens));
	}

	@PostMapping("/refresh")
	public ResponseEntity<APIResponse<AuthResponseDto>> refresh(
			@CookieValue(name = "refreshToken", required = false) String refreshToken,
			HttpServletRequest httpRequest) {
		AuthResponseDto refreshed = authService.refreshAccessToken(refreshToken, httpRequest);

		ResponseCookie newCookie = createRefreshCookie(refreshed.getRefreshToken(), 7 * 24 * 60 * 60);
		refreshed.setRefreshToken(null);

		return ResponseEntity.ok()
				.header(HttpHeaders.SET_COOKIE, newCookie.toString())
				.body(APIResponseBuilder.success(200, "Token refreshed", refreshed));
	}

	@PostMapping("/logout")
	public ResponseEntity<APIResponse<Map<String, String>>> logout(
			@RequestHeader(value = "Authorization", required = false) String authHeader,
			@CookieValue(name = "refreshToken", required = false) String refreshToken,
			HttpServletRequest httpRequest) {
		authService.logout(authHeader, refreshToken, httpRequest);

		ResponseCookie cleanCookie = createRefreshCookie("", 0);

		return ResponseEntity.ok()
				.header(HttpHeaders.SET_COOKIE, cleanCookie.toString())
				.body(APIResponseBuilder.success(200, "Logged out", Map.of("status", "revoked")));
	}

	@PostMapping("/forgot-password")
	public ResponseEntity<APIResponse<Map<String, String>>> forgotPassword(
			@Valid @RequestBody ForgotPasswordRequestDto request,
			HttpServletRequest httpRequest) {
		String resetToken = authService.requestPasswordReset(request.getEmail(), httpRequest);
		return ResponseEntity.ok(APIResponseBuilder.success(
				200,
				"Reset token generated. Use it below to set a new password.",
				Map.of("resetToken", resetToken, "expiresInMinutes", "10")
		));
	}

	@PostMapping("/reset-password")
	public ResponseEntity<APIResponse<Map<String, String>>> resetPassword(
			@Valid @RequestBody ResetPasswordRequestDto request,
			HttpServletRequest httpRequest) {
		authService.resetPassword(request, httpRequest);
		return ResponseEntity.ok(APIResponseBuilder.success(
				200,
				"Password reset successfully. You can now sign in.",
				Map.of("status", "reset")
		));
	}
}
