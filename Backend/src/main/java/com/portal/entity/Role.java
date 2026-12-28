package com.portal.entity;

public enum Role {
	 USER,
	    ADMIN,
	    SUPERADMIN;

	    public String asAuthority() {
	        return "ROLE_" + this.name();
	    }
}
