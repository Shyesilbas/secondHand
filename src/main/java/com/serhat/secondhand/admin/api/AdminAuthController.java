package com.serhat.secondhand.admin.api;

import com.serhat.secondhand.admin.application.AdminAuthService;
import com.serhat.secondhand.admin.dto.AdminLoginRequest;
import com.serhat.secondhand.admin.dto.AdminProfileDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.core.security.ClientIpResolver;
import com.serhat.secondhand.core.security.CookieUtils;
import com.serhat.secondhand.core.security.PublicEndpoint;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/auth")
@RequiredArgsConstructor
@Tag(name = "Admin Auth", description = "Isolated authentication endpoints for administrators (admins table)")
public class AdminAuthController {

    private final AdminAuthService adminAuthService;
    private final CookieUtils cookieUtils;
    private final ClientIpResolver clientIpResolver;

    @PublicEndpoint
    @PostMapping("/login")
    @Operation(summary = "Admin login with email or adminNo (sets sh_admin_at / sh_admin_rt cookies)")
    public ResponseEntity<AdminProfileDto> login(
            @Valid @RequestBody AdminLoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        var result = adminAuthService.login(request, clientIpResolver.resolve(httpRequest));
        cookieUtils.setAdminAccessTokenCookie(httpResponse, result.accessToken());
        cookieUtils.setAdminRefreshTokenCookie(httpResponse, result.refreshToken());
        return ResponseEntity.ok(result.profile());
    }

    @PublicEndpoint
    @PostMapping("/refresh")
    @Operation(summary = "Rotate admin refresh token (sh_admin_rt)")
    public ResponseEntity<AdminProfileDto> refresh(
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String rt = cookieUtils.getAdminRefreshTokenFromCookies(httpRequest).orElse(null);
        var result = adminAuthService.refresh(rt);
        cookieUtils.setAdminAccessTokenCookie(httpResponse, result.accessToken());
        cookieUtils.setAdminRefreshTokenCookie(httpResponse, result.refreshToken());
        return ResponseEntity.ok(result.profile());
    }

    @PostMapping("/logout")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Admin logout (revokes admin tokens, sets availability AWAY and clears admin cookies)")
    public ResponseEntity<Void> logout(
            @AuthenticationPrincipal AdminAccount admin,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String rt = cookieUtils.getAdminRefreshTokenFromCookies(httpRequest).orElse(null);
        String at = cookieUtils.getAdminAccessTokenFromCookies(httpRequest).orElse(null);
        adminAuthService.logout(admin.getId(), rt, at);
        cookieUtils.clearAdminAuthCookies(httpResponse);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Get current admin profile and live task metrics")
    public ResponseEntity<AdminProfileDto> me(@AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.ok(adminAuthService.getMe(admin.getId()));
    }
}
