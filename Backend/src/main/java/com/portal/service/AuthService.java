package com.portal.service;

import com.portal.dto.AuthResponseDto;
import com.portal.dto.LoginRequestDto;
import com.portal.dto.RegisterRequestDto;
import com.portal.dto.ResetPasswordRequestDto;
import com.portal.dto.VerifyTwoFactorRequestDto;

import jakarta.servlet.http.HttpServletRequest;

public interface AuthService {
	AuthResponseDto register(RegisterRequestDto request, HttpServletRequest httpRequest);
	AuthResponseDto issueTokensForEmail(String email, HttpServletRequest httpRequest);
	AuthResponseDto refreshAccessToken(String refreshToken, HttpServletRequest httpRequest);
	AuthResponseDto login(LoginRequestDto request, HttpServletRequest httpRequest);
	AuthResponseDto verifyTwoFactor(VerifyTwoFactorRequestDto request, HttpServletRequest httpRequest);
	void logout(String authHeader, String refreshToken, HttpServletRequest httpRequest);
	String requestPasswordReset(String email, HttpServletRequest httpRequest);
	void resetPassword(ResetPasswordRequestDto request, HttpServletRequest httpRequest);
}
