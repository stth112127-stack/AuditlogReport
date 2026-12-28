package com.portal.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter @Setter
public class CreateReportRequestDto {
	// ALERT_REPORT | ROLE_UPGRADE | DELETE_USER
	@Pattern(regexp = "^(ALERT_REPORT|ROLE_UPGRADE|DELETE_USER)$", message = "Invalid report type.")
	private String type;

	private Long alertId;
	private Long targetUserId;

	@Email(message = "Invalid target email address.")
	private String targetEmail;

	private String requestedRole;

	@NotBlank(message = "Please enter a short note (4 to 300 characters).")
	@Size(min = 4, max = 300, message = "Please enter a short note (4 to 300 characters).")
	private String note;
}
