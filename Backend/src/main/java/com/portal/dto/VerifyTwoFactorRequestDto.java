package com.portal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;

@Getter @Setter
public class VerifyTwoFactorRequestDto {
	@NotBlank(message = "2FA challenge token is required.")
	private String challengeToken;

	@NotBlank(message = "OTP code is required.")
	@Pattern(regexp = "\\d{6}", message = "OTP must be a 6-digit code.")
	private String otp;
}
