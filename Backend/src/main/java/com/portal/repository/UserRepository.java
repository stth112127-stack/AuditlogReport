package com.portal.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.portal.entity.Role;
import com.portal.entity.UserEntity;

public interface UserRepository extends JpaRepository<UserEntity, Long> {

	Optional<UserEntity> findByEmail(String email);

	boolean existsByEmail(String email);

	long countByRole(Role role);

	long countByEnabledTrue();

	List<UserEntity> findByRoleIn(List<Role> roles);

	@Query("""
			SELECT u FROM UserEntity u
			WHERE (:query = ''
			       OR LOWER(u.email) LIKE LOWER(CONCAT('%', :query, '%'))
			       OR LOWER(u.username) LIKE LOWER(CONCAT('%', :query, '%')))
			  AND (:role IS NULL OR u.role = :role)
			""")
	Page<UserEntity> findFilteredUsers(
			@Param("query") String query,
			@Param("role") Role role,
			Pageable pageable
	);
}
