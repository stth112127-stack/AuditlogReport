package com.portal.controller;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.portal.entity.NotificationEntity;
import com.portal.response.APIResponse;
import com.portal.response.APIResponseBuilder;
import com.portal.service.NotificationService;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

	private final NotificationService notificationService;

	public NotificationController(NotificationService notificationService) {
		this.notificationService = notificationService;
	}

	@GetMapping
	public ResponseEntity<APIResponse<Map<String, Object>>> myNotifications(
			Authentication auth,
			@RequestParam(value = "category", required = false) String category,
			@RequestParam(value = "unreadOnly", defaultValue = "false") boolean unreadOnly) {
		String email = resolveEmail(auth);
		String cat = (category != null) ? category.trim().toUpperCase() : "ALL";

		List<NotificationEntity> all = notificationService.getForUser(email);
		long unreadCount = notificationService.countUnread(email);

		List<NotificationEntity> filtered = all.stream()
				.filter(n -> "ALL".equals(cat) || cat.isEmpty() || n.getCategory().equalsIgnoreCase(cat))
				.filter(n -> !unreadOnly || !n.isRead())
				.toList();

		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("unreadCount", unreadCount);
		payload.put("totalCount", all.size());
		payload.put("notifications", filtered);
		return ResponseEntity.ok(APIResponseBuilder.success(200, "Notifications loaded", payload));
	}

	@PutMapping("/{id}/read")
	public ResponseEntity<APIResponse<Map<String, String>>> markNotificationRead(
			Authentication auth,
			@PathVariable long id) {
		notificationService.markRead(id, resolveEmail(auth));
		return ResponseEntity.ok(APIResponseBuilder.success(200, "Marked as read", Map.of("status", "read")));
	}

	@PutMapping("/read-all")
	public ResponseEntity<APIResponse<Map<String, Object>>> markAllNotificationsRead(Authentication auth) {
		int updated = notificationService.markAllRead(resolveEmail(auth));
		return ResponseEntity.ok(APIResponseBuilder.success(200, "All notifications marked read", Map.of("updated", updated)));
	}

	private String resolveEmail(Authentication auth) {
		return (auth != null && auth.getName() != null) ? auth.getName() : "anonymous";
	}
}
