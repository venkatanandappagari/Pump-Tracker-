package com.pumptracker.api.service;

import com.pumptracker.api.domain.dto.request.LoginRequest;
import com.pumptracker.api.domain.dto.response.AuthResponse;

public interface AuthService {
    AuthResponse login(LoginRequest request);
    AuthResponse refreshToken(String refreshToken);
    void logout(String refreshToken);
}
