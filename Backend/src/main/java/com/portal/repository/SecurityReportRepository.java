package com.portal.repository;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import com.portal.entity.SecurityReportEntity;

public interface SecurityReportRepository extends JpaRepository<SecurityReportEntity, Long> {

	List<SecurityReportEntity> findAllByOrderByCreatedAtDesc();

	List<SecurityReportEntity> findByReporterEmailOrderByCreatedAtDesc(String reporterEmail);

	Page<SecurityReportEntity> findByStatusOrderByCreatedAtDesc(String status, Pageable pageable);

	Page<SecurityReportEntity> findByStatusNotOrderByCreatedAtDesc(String status, Pageable pageable);

	long countByStatus(String status);

	boolean existsByAlertIdAndStatus(Long alertId, String status);

	boolean existsByTargetUserIdAndStatus(Long targetUserId, String status);
}
