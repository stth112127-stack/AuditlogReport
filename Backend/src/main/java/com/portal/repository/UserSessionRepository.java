package com.portal.repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.transaction.annotation.Transactional;

import com.portal.entity.UserSessionEntity;

public interface UserSessionRepository extends JpaRepository<UserSessionEntity, Long> {

	Optional<UserSessionEntity> findByRefreshToken(String refreshTokenHash);

	List<UserSessionEntity> findByUserEmailAndRevokedFalseAndExpiresAtAfterOrderByCreatedAtDesc(
			String userEmail,
			Instant now
	);

	List<UserSessionEntity> findByRevokedFalseAndExpiresAtAfterOrderByCreatedAtDesc(Instant now);

	List<UserSessionEntity> findByUserEmailAndDeviceLabelAndIpAddressAndRevokedFalse(
			String userEmail,
			String deviceLabel,
			String ipAddress
	);

	@Modifying
	@Transactional
	long deleteByRevokedTrueOrExpiresAtBefore(Instant now);
}
