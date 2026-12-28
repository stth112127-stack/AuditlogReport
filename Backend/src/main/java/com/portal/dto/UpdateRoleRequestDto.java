package com.portal.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter @Setter
public class UpdateRoleRequestDto {
	@NotBlank(message = "Role is required.")
	private String role;
}
