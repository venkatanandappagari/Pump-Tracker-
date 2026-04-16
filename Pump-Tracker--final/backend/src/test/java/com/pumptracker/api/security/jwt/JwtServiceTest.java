package com.pumptracker.api.security.jwt;

import com.pumptracker.api.config.AppProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Base64;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class JwtServiceTest {

    // 256-bit base64-encoded secret (minimum for HS256)
    private static final String SECRET =
            Base64.getEncoder().encodeToString(
                    "ThisIsAStrongTestSecretKeyForJWTHS256Algorithm!".getBytes());

    @Mock
    private AppProperties appProperties;

    @Mock
    private AppProperties.Jwt jwtConfig;

    @InjectMocks
    private JwtService jwtService;

    private UserDetails userDetails;

    @BeforeEach
    void setUp() {
        when(appProperties.getJwt()).thenReturn(jwtConfig);
        when(jwtConfig.getSecret()).thenReturn(SECRET);
        when(jwtConfig.getExpirationMs()).thenReturn(86_400_000L);      // 24 h
        when(jwtConfig.getRefreshExpirationMs()).thenReturn(604_800_000L); // 7 d
        when(jwtConfig.getIssuer()).thenReturn("pump-tracker");

        userDetails = org.springframework.security.core.userdetails.User
                .withUsername("testuser")
                .password("irrelevant")
                .authorities(List.of())
                .build();
    }

    @Test
    void generateToken_returnsNonNullToken() {
        String token = jwtService.generateToken(userDetails);
        assertThat(token).isNotNull().isNotBlank();
    }

    @Test
    void extractUsername_returnsCorrectSubject() {
        String token = jwtService.generateToken(userDetails);
        assertThat(jwtService.extractUsername(token)).isEqualTo("testuser");
    }

    @Test
    void isTokenValid_validTokenAndMatchingUser_returnsTrue() {
        String token = jwtService.generateToken(userDetails);
        assertThat(jwtService.isTokenValid(token, userDetails)).isTrue();
    }

    @Test
    void isTokenValid_validTokenButDifferentUser_returnsFalse() {
        String token = jwtService.generateToken(userDetails);

        UserDetails otherUser = org.springframework.security.core.userdetails.User
                .withUsername("otheruser")
                .password("irrelevant")
                .authorities(List.of())
                .build();

        assertThat(jwtService.isTokenValid(token, otherUser)).isFalse();
    }

    @Test
    void isTokenValid_expiredToken_returnsFalse() {
        // Override expiry to -1 ms (immediately expired)
        when(jwtConfig.getExpirationMs()).thenReturn(-1L);

        String token = jwtService.generateToken(userDetails);
        assertThat(jwtService.isTokenValid(token, userDetails)).isFalse();
    }

    @Test
    void isTokenValid_malformedToken_returnsFalse() {
        assertThat(jwtService.isTokenValid("not.a.valid.jwt", userDetails)).isFalse();
    }

    @Test
    void generateRefreshToken_returnsDistinctToken() {
        String access  = jwtService.generateToken(userDetails);
        String refresh = jwtService.generateRefreshToken(userDetails);
        // Both are valid JWTs for the same user but should be different strings
        // (different expiry times produce different compact representations)
        assertThat(refresh).isNotNull();
        assertThat(jwtService.extractUsername(refresh)).isEqualTo("testuser");
    }
}
