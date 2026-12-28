package com.portal.dto;

import lombok.Getter;
import lombok.Setter;

@Getter @Setter
public class UpdateStatusRequestDto {
	private boolean enabled;
	private String currentPassword;
}
