package com.pumptracker.api.domain.dto.response;

import com.pumptracker.api.domain.enums.UserRole;
import lombok.Builder;
import lombok.Data;

import java.time.Instant;

@Data
@Builder
public class AuthResponse {
    private String   accessToken;
    private String   refreshToken;
    private String   tokenType;
    private long     expiresIn;
    private Long     userId;
    private String   username;
    private String   email;
    private String   fullName;
    private UserRole role;
    private Long     tenantId;
    private String   tenantName;
    private Instant  issuedAt;
}
