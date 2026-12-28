package com.portal.service;

import java.util.List;

import org.springframework.stereotype.Service;

import com.portal.entity.NotificationEntity;
import com.portal.entity.Role;
import com.portal.entity.UserEntity;
import com.portal.repository.NotificationRepository;
import com.portal.repository.UserRepository;

@Service
public class NotificationService {

	private final NotificationRepository notifRepo;
	private final UserRepository userRepo;

	public NotificationService(NotificationRepository notifRepo, UserRepository userRepo) {
		this.notifRepo = notifRepo;
		this.userRepo = userRepo;
	}

	public void notifyUser(
			String recipientEmail,
			String category,
			String title,
			String message,
			String linkUrl) {
		if (recipientEmail == null || recipientEmail.isBlank()) {
			return;
		}
		notifRepo.save(new NotificationEntity(
				recipientEmail.trim().toLowerCase(),
				category,
				title,
				truncate(message, 300),
				linkUrl
		));
	}

	public void notifyByRoles(
			List<Role> roles,
			String category,
			String title,
			String message,
			String linkUrl) {
		notifyByRoles(roles, category, title, message, linkUrl, null);
	}

	public void notifyByRoles(
			List<Role> roles,
			String category,
			String title,
			String message,
			String linkUrl,
			String excludeEmail) {
		String excluded = (excludeEmail != null) ? excludeEmail.trim().toLowerCase() : "";
		List<UserEntity> recipients = userRepo.findByRoleIn(roles);
		for (UserEntity user : recipients) {
			String recipient = user.getEmail().trim().toLowerCase();
			if (user.isEnabled() && (excluded.isEmpty() || !recipient.equals(excluded))) {
				notifRepo.save(new NotificationEntity(
						recipient,
						category,
						title,
						truncate(message, 300),
						linkUrl
				));
			}
		}
	}

	public Role findUserRole(String email) {
		if (email == null || email.isBlank()) {
			return null;
		}
		return userRepo.findByEmail(email.trim().toLowerCase())
				.map(UserEntity::getRole)
				.orElse(null);
	}

	public List<NotificationEntity> getForUser(String email) {
		return notifRepo.findTop100ByRecipientEmailOrderByCreatedAtDesc(email.trim().toLowerCase());
	}

	public long countUnread(String email) {
		return notifRepo.countByRecipientEmailAndIsReadFalse(email.trim().toLowerCase());
	}

	public void markRead(long id, String email) {
		NotificationEntity notif = notifRepo.findById(id)
				.orElseThrow(() -> new IllegalArgumentException("Notification not found."));
		if (!notif.getRecipientEmail().equalsIgnoreCase(email)) {
			throw new IllegalArgumentException("You can only mark your own notifications as read.");
		}
		if (!notif.isRead()) {
			notif.setRead(true);
			notifRepo.save(notif);
		}
	}

	public int markAllRead(String email) {
		return notifRepo.markAllReadForRecipient(email.trim().toLowerCase());
	}

	private String truncate(String s, int max) {
		if (s == null) return "";
		return s.length() > max ? s.substring(0, max) : s;
	}
}
