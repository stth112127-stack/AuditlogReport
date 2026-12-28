package com.portal.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.portal.entity.AuditLogArchiveEntity;

public interface AuditLogArchiveRepository extends JpaRepository<AuditLogArchiveEntity, Long> {
}
