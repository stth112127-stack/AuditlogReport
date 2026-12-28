package com.portal.security;

import jakarta.servlet.http.HttpServletRequest;

public final class RequestInfoUtil {

	private RequestInfoUtil() {
	}

	public static String extractIp(HttpServletRequest request) {
		if (request == null) {
			return "unknown";
		}
		String forwarded = request.getHeader("X-Forwarded-For");
		if (forwarded != null && !forwarded.isBlank()) {
			return forwarded.split(",")[0].trim();
		}
		String ip = request.getRemoteAddr();
		if ("0:0:0:0:0:0:0:1".equals(ip) || "::1".equals(ip)) {
			return "127.0.0.1";
		}
		return (ip != null && !ip.isBlank()) ? ip : "unknown";
	}

	public static String extractUserAgent(HttpServletRequest request) {
		if (request == null) {
			return "Unknown device";
		}
		String ua = request.getHeader("User-Agent");
		if (ua == null || ua.isBlank()) {
			return "Unknown device";
		}
		return ua.length() > 240 ? ua.substring(0, 240) : ua;
	}

	public static String toFriendlyDevice(String userAgent) {
		if (userAgent == null || userAgent.isBlank()) {
			return "Unknown device";
		}
		String browser = "Browser";
		if (userAgent.contains("Edg/")) browser = "Edge";
		else if (userAgent.contains("Chrome/")) browser = "Chrome";
		else if (userAgent.contains("Firefox/")) browser = "Firefox";
		else if (userAgent.contains("Safari/")) browser = "Safari";
		else if (userAgent.contains("Postman")) browser = "Postman";

		String os = "";
		if (userAgent.contains("Windows")) os = "Windows";
		else if (userAgent.contains("Mac OS X")) os = "macOS";
		else if (userAgent.contains("Android")) os = "Android";
		else if (userAgent.contains("iPhone") || userAgent.contains("iPad")) os = "iOS";
		else if (userAgent.contains("Linux")) os = "Linux";

		return os.isEmpty() ? browser : browser + " on " + os;
	}
}
