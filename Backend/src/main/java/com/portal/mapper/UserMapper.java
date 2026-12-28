package com.portal.mapper;

import com.portal.dto.AuthResponseDto;
import com.portal.dto.RegisterRequestDto;
import com.portal.entity.Role;
import com.portal.entity.UserEntity;

public class UserMapper {

	public static UserEntity toUserEntity(RegisterRequestDto request, String normalizedEmail, String encodedPassword, Role role) {
		return new UserEntity(
				request.getUsername().trim(),
				normalizedEmail,
				encodedPassword,
				role
		);
	}

	public static AuthResponseDto toAuthResponseDto(String token, UserEntity user) {
		return new AuthResponseDto(
				token,
				user.getUsername(),
				user.getEmail(),
				user.getRole()
		);
	}

	public static AuthResponseDto toAuthResponseDto(String token, String refreshToken, UserEntity user) {
		AuthResponseDto dto = new AuthResponseDto(
				token,
				user.getUsername(),
				user.getEmail(),
				user.getRole()
		);
		dto.setRefreshToken(refreshToken);
		return dto;
	}
}
