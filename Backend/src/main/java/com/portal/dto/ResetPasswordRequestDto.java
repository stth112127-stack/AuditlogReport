package com.portal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter @Setter
public class ResetPasswordRequestDto {
	@NotBlank(message = "Reset token is required.")
	private String token;

	@NotBlank(message = "New password is required.")
	@Size(min = 8, max = 8, message = "Password must be exactly 8 characters.")
	private String newPassword;
}
