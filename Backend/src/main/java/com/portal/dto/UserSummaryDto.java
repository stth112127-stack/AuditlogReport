package com.portal.dto;

import com.portal.entity.Role;
import com.portal.entity.UserEntity;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class UserSummaryDto {
	private long id;
	private String username;
	private String email;
	private Role role;
	private boolean enabled;
	private boolean twoFactorEnabled;

	public static UserSummaryDto fromEntity(UserEntity user) {
		return new UserSummaryDto(
				user.getId(),
				user.getUsername(),
				user.getEmail(),
				user.getRole(),
				user.isEnabled(),
				user.isTwoFactorEnabled()
		);
	}
}
