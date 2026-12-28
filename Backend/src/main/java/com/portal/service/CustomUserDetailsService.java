package com.portal.service;

import java.util.List;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import com.portal.entity.Role;
import com.portal.entity.UserEntity;
import com.portal.repository.UserRepository;

@Service
public class CustomUserDetailsService implements UserDetailsService {

	private final UserRepository userRepo;

	public CustomUserDetailsService(UserRepository userRepo) {
		this.userRepo = userRepo;
	}

	@Override
	public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
		String normalizedEmail = (email != null) ? email.trim().toLowerCase() : "";
		UserEntity user = userRepo.findByEmail(normalizedEmail)
				.orElseThrow(() -> new UsernameNotFoundException("Account not found for email: " + normalizedEmail));

		Role role = (user.getRole() != null) ? user.getRole() : Role.USER;
		String authority = role.asAuthority();
		List<SimpleGrantedAuthority> authorities = List.of(new SimpleGrantedAuthority(authority));

		return org.springframework.security.core.userdetails.User
				.withUsername(user.getEmail())
				.password(user.getPassword())
				.authorities(authorities)
				.disabled(!user.isEnabled())
				.build();
	}
}
