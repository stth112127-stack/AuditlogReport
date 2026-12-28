package com.portal.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import com.portal.entity.NotificationEntity;

public interface NotificationRepository extends JpaRepository<NotificationEntity, Long> {

	List<NotificationEntity> findTop100ByRecipientEmailOrderByCreatedAtDesc(String recipientEmail);

	long countByRecipientEmailAndIsReadFalse(String recipientEmail);

	@Modifying
	@Transactional
	@Query("UPDATE NotificationEntity n SET n.isRead = true WHERE n.recipientEmail = :email AND n.isRead = false")
	int markAllReadForRecipient(@Param("email") String email);
}
