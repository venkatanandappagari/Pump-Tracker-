package com.pumptracker.api.service.impl;

import com.pumptracker.api.config.AppProperties;
import com.pumptracker.api.domain.dto.request.LoginRequest;
import com.pumptracker.api.domain.dto.response.AuthResponse;
import com.pumptracker.api.domain.entity.User;
import com.pumptracker.api.exception.ResourceNotFoundException;
import com.pumptracker.api.repository.UserRepository;
import com.pumptracker.api.security.jwt.JwtService;
import com.pumptracker.api.service.AuthService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final AuthenticationManager authenticationManager;
    private final JwtService            jwtService;
    private final UserRepository        userRepository;
    private final AppProperties         appProperties;

    @Override
    @Transactional
    public AuthResponse login(LoginRequest request) {
        // Spring Security validates credentials — throws BadCredentialsException if wrong
        Authentication auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.username(), request.password()));

        User user = (User) auth.getPrincipal();

        // Update last login timestamp
        user.setLastLoginAt(Instant.now());
        userRepository.save(user);

        String accessToken  = jwtService.generateToken(user);
        String refreshToken = jwtService.generateRefreshToken(user);

        log.info("User '{}' logged in successfully", user.getUsername());

        return buildAuthResponse(user, accessToken, refreshToken);
    }

    @Override
    @Transactional
    public AuthResponse refreshToken(String refreshToken) {
        String username = jwtService.extractUsername(refreshToken);
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User", username));

        if (!jwtService.isTokenValid(refreshToken, user)) {
            throw new IllegalArgumentException("Refresh token is invalid or expired");
        }

        String newAccessToken  = jwtService.generateToken(user);
        String newRefreshToken = jwtService.generateRefreshToken(user);

        return buildAuthResponse(user, newAccessToken, newRefreshToken);
    }

    @Override
    public void logout(String refreshToken) {
        // With stateless JWT, logout is handled client-side by discarding tokens.
        // For production, add token to a blocklist (Redis recommended).
        log.debug("Logout requested — client should discard tokens.");
    }

    // ── Private helpers ───────────────────────────────────────────────────

    private AuthResponse buildAuthResponse(User user, String accessToken, String refreshToken) {
        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .tokenType("Bearer")
                .expiresIn(appProperties.getJwt().getExpirationMs() / 1000)
                .userId(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole())
                .tenantId(user.getTenant().getId())
                .tenantName(user.getTenant().getName())
                .issuedAt(Instant.now())
                .build();
    }
}
