package com.portal.repository;

import java.time.Instant;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.portal.entity.AuditLogEntity;

public interface AuditLogRepository extends JpaRepository<AuditLogEntity, Long> {

	@Query("""
			SELECT a FROM AuditLogEntity a
			WHERE (:actor = '' OR LOWER(a.actorEmail) LIKE LOWER(CONCAT('%', :actor, '%')))
			  AND (:action = '' OR a.action = :action)
			  AND (:fromTime IS NULL OR a.createdAt >= :fromTime)
			  AND (:toTime IS NULL OR a.createdAt <= :toTime)
			""")
	Page<AuditLogEntity> findFilteredLogs(
			@Param("actor") String actor,
			@Param("action") String action,
			@Param("fromTime") Instant fromTime,
			@Param("toTime") Instant toTime,
			Pageable pageable
	);

	@Query("""
			SELECT COUNT(a) FROM AuditLogEntity a
			WHERE a.statusCode = :statusCode
			  AND (:actor = '' OR LOWER(a.actorEmail) LIKE LOWER(CONCAT('%', :actor, '%')))
			  AND (:action = '' OR a.action = :action)
			  AND (:fromTime IS NULL OR a.createdAt >= :fromTime)
			  AND (:toTime IS NULL OR a.createdAt <= :toTime)
			""")
	long countFilteredByStatus(
			@Param("actor") String actor,
			@Param("action") String action,
			@Param("fromTime") Instant fromTime,
			@Param("toTime") Instant toTime,
			@Param("statusCode") int statusCode
	);

	@Query("""
			SELECT COUNT(a) FROM AuditLogEntity a
			WHERE (a.action LIKE 'LOGIN_FAILED%' OR a.action LIKE '%LOCKED%')
			  AND (:actor = '' OR LOWER(a.actorEmail) LIKE LOWER(CONCAT('%', :actor, '%')))
			  AND (:action = '' OR a.action = :action)
			  AND (:fromTime IS NULL OR a.createdAt >= :fromTime)
			  AND (:toTime IS NULL OR a.createdAt <= :toTime)
			""")
	long countFilteredFailedOrLocked(
			@Param("actor") String actor,
			@Param("action") String action,
			@Param("fromTime") Instant fromTime,
			@Param("toTime") Instant toTime
	);

	@Query("SELECT DISTINCT a.action FROM AuditLogEntity a ORDER BY a.action ASC")
	List<String> findDistinctActions();

	List<AuditLogEntity> findByCreatedAtAfterOrderByCreatedAtDesc(Instant since);

	List<AuditLogEntity> findByCreatedAtBefore(Instant cutoff);
}
