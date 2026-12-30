package com.careslot.booking.controller;

import com.careslot.booking.dto.AuthDtos.*;
import com.careslot.booking.security.AuthRateLimiter;
import com.careslot.booking.security.JwtAuthenticationFilter;
import com.careslot.booking.security.UserPrincipal;
import com.careslot.booking.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final AuthRateLimiter rateLimiter;

    @Value("${app.cookie.secure:false}")
    private boolean cookieSecure;

    @Value("${app.cookie.same-site:Lax}")
    private String cookieSameSite;

    @Value("${app.jwt.expiration-ms:28800000}")
    private long jwtExpirationMs;

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(
            @Valid @RequestBody RegisterRequest request,
            @RequestHeader(value = "X-Portal", defaultValue = "patient") String portal,
            HttpServletRequest httpReq,
            HttpServletResponse httpRes
    ) {
        String key = "reg:" + clientIp(httpReq);
        rateLimiter.checkAllowed(key);
        try {
            AuthResponse auth = authService.register(request);
            setAuthCookie(httpRes, portal, auth.token());
            return ResponseEntity.status(HttpStatus.CREATED).body(auth);
        } catch (RuntimeException ex) {
            rateLimiter.recordFailure(key);
            throw ex;
        }
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @Valid @RequestBody LoginRequest request,
            @RequestHeader(value = "X-Portal", defaultValue = "patient") String portal,
            HttpServletRequest httpReq,
            HttpServletResponse httpRes
    ) {
        String key = "login:" + clientIp(httpReq) + ":" + request.email().trim().toLowerCase();
        rateLimiter.checkAllowed(key);
        try {
            AuthResponse auth = authService.login(request);
            rateLimiter.clear(key);
            setAuthCookie(httpRes, portal, auth.token());
            return ResponseEntity.ok(auth);
        } catch (RuntimeException ex) {
            rateLimiter.recordFailure(key);
            throw ex;
        }
    }

    @PostMapping("/doctor-login")
    public ResponseEntity<AuthResponse> doctorLogin(
            @Valid @RequestBody DoctorLoginRequest request,
            HttpServletRequest httpReq,
            HttpServletResponse httpRes
    ) {
        String key = "doc:" + clientIp(httpReq) + ":" + request.doctorCode().trim().toUpperCase();
        rateLimiter.checkAllowed(key);
        try {
            AuthResponse auth = authService.loginDoctor(request);
            rateLimiter.clear(key);
            setAuthCookie(httpRes, "doctor", auth.token());
            return ResponseEntity.ok(auth);
        } catch (RuntimeException ex) {
            rateLimiter.recordFailure(key);
            throw ex;
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @RequestHeader(value = "X-Portal", defaultValue = "patient") String portal,
            HttpServletResponse httpRes
    ) {
        ResponseCookie clear = ResponseCookie.from(JwtAuthenticationFilter.cookieNameForPortal(portal), "")
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path("/")
                .maxAge(0)
                .build();
        httpRes.addHeader(HttpHeaders.SET_COOKIE, clear.toString());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/setup-status")
    public ResponseEntity<SetupStatusResponse> setupStatus() {
        return ResponseEntity.ok(authService.getSetupStatus());
    }

    @PostMapping("/setup-admin")
    public ResponseEntity<AuthResponse> setupAdmin(
            @Valid @RequestBody SetupAdminRequest request,
            HttpServletResponse httpRes
    ) {
        AuthResponse auth = authService.setupFirstAdmin(request);
        setAuthCookie(httpRes, "admin", auth.token());
        return ResponseEntity.status(HttpStatus.CREATED).body(auth);
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> me(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(authService.getCurrentUser(principal));
    }

    @PutMapping("/me")
    public ResponseEntity<UserResponse> updateProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        return ResponseEntity.ok(authService.updateProfile(principal, request));
    }

    @PutMapping("/change-password")
    public ResponseEntity<Void> changePassword(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        authService.changePassword(principal, request);
        return ResponseEntity.noContent().build();
    }

    private void setAuthCookie(HttpServletResponse res, String portal, String token) {
        ResponseCookie cookie = ResponseCookie.from(JwtAuthenticationFilter.cookieNameForPortal(portal), token)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path("/")
                .maxAge(Duration.ofMillis(jwtExpirationMs))
                .build();
        res.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private String clientIp(HttpServletRequest req) {
        String fwd = req.getHeader("X-Forwarded-For");
        return (fwd != null && !fwd.isBlank()) ? fwd.split(",")[0].trim() : req.getRemoteAddr();
    }
}
