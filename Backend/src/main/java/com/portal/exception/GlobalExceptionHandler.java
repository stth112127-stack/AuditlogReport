package com.portal.exception;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import com.portal.response.APIResponse;
import com.portal.response.APIResponseBuilder;

@RestControllerAdvice
public class GlobalExceptionHandler {

	@ExceptionHandler(MethodArgumentNotValidException.class)
	public ResponseEntity<APIResponse<Object>> handleValidation(MethodArgumentNotValidException ex) {
		String message = ex.getBindingResult().getFieldErrors().stream()
				.map(FieldError::getDefaultMessage)
				.filter(m -> m != null && !m.isBlank())
				.findFirst()
				.orElse("Validation failed.");
		return ResponseEntity
				.status(HttpStatus.BAD_REQUEST)
				.body(APIResponseBuilder.error(400, message));
	}

	@ExceptionHandler(IllegalArgumentException.class)
	public ResponseEntity<APIResponse<Object>> handleIllegalArgument(IllegalArgumentException ex) {
		String message = ex.getMessage() != null ? ex.getMessage() : "Invalid request.";
		HttpStatus status = message.toLowerCase().contains("already registered")
				|| message.toLowerCase().contains("already reported")
				|| message.toLowerCase().contains("pending request already exists")
				? HttpStatus.CONFLICT
				: HttpStatus.BAD_REQUEST;
		return ResponseEntity
				.status(status)
				.body(APIResponseBuilder.error(status.value(), message));
	}

	@ExceptionHandler(DisabledException.class)
	public ResponseEntity<APIResponse<Object>> handleDisabled(DisabledException ex) {
		return ResponseEntity
				.status(HttpStatus.FORBIDDEN)
				.body(APIResponseBuilder.error(403, "Your account has been disabled by an administrator."));
	}

	@ExceptionHandler(LockedException.class)
	public ResponseEntity<APIResponse<Object>> handleLocked(LockedException ex) {
		String message = ex.getMessage() != null ? ex.getMessage() : "Account is temporarily locked.";
		return ResponseEntity
				.status(HttpStatus.TOO_MANY_REQUESTS)
				.body(APIResponseBuilder.error(429, message));
	}

	@ExceptionHandler({BadCredentialsException.class, UsernameNotFoundException.class})
	public ResponseEntity<APIResponse<Object>> handleAuthFailure(Exception ex) {
		return ResponseEntity
				.status(HttpStatus.UNAUTHORIZED)
				.body(APIResponseBuilder.error(401, "Invalid email or password."));
	}

	@ExceptionHandler(DataIntegrityViolationException.class)
	public ResponseEntity<APIResponse<Object>> handleDataIntegrity(DataIntegrityViolationException ex) {
		return ResponseEntity
				.status(HttpStatus.CONFLICT)
				.body(APIResponseBuilder.error(409, "This email is already registered."));
	}

	@ExceptionHandler(Exception.class)
	public ResponseEntity<APIResponse<Object>> handleGeneric(Exception ex) {
		return ResponseEntity
				.status(HttpStatus.INTERNAL_SERVER_ERROR)
				.body(APIResponseBuilder.error(500, "Something went wrong. Please try again."));
	}
}
