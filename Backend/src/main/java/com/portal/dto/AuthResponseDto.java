package com.portal.dto;

import com.portal.entity.Role;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class AuthResponseDto {

	public AuthResponseDto(String token, String username, String email, Role role) {
		this.token = token;
		this.username = username;
		this.email = email;
		this.role = role;
	}

	public AuthResponseDto(String token, String refreshToken, String username, String email, Role role) {
		this.token = token;
		this.refreshToken = refreshToken;
		this.username = username;
		this.email = email;
		this.role = role;
	}

	private String token;
	private String refreshToken;
	private String username;
	private String email;
	private Role role;
	private boolean requiresTwoFactor = false;
	private String challengeToken;
	private String demoOtp;
}
