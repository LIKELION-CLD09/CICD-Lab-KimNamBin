package com.example.Proj_Part2_KimNamBin.controller;

import com.example.Proj_Part2_KimNamBin.dto.LoginRequest;
import com.example.Proj_Part2_KimNamBin.dto.SignupRequest;
import com.example.Proj_Part2_KimNamBin.domain.User;
import com.example.Proj_Part2_KimNamBin.repository.UserRepository;
import com.example.Proj_Part2_KimNamBin.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PatchMapping;


import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository securityContextRepository = new HttpSessionSecurityContextRepository();

    @PostMapping("/auth/signup")
    public ResponseEntity<?> signup(@Valid @RequestBody SignupRequest request) {
        authService.signup(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("message", "회원가입이 완료되었습니다."));
    }

    @PostMapping("/auth/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request,
                                   HttpServletRequest httpRequest,
                                   HttpServletResponse httpResponse) {
        UsernamePasswordAuthenticationToken token =
                new UsernamePasswordAuthenticationToken(request.getLoginId(), request.getPassword());

        Authentication authentication = authenticationManager.authenticate(token);

        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, httpRequest, httpResponse);

        User user = userRepository.findByLoginId(authentication.getName())
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        return ResponseEntity.ok(Map.of(
                "message", "로그인 성공",
                "loginId", user.getLoginId(),
                "name", user.getName(),
                "department", user.getDepartment(),
                "email", user.getEmail(),
                "role", user.getRole().name()
        ));
    }

    @PostMapping("/auth/logout")
    public ResponseEntity<?> logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        return ResponseEntity.ok(Map.of("message", "로그아웃 되었습니다."));
    }

    @GetMapping("/users/me")
    public ResponseEntity<?> getMyInfo(Authentication authentication) {
        User user = userRepository.findByLoginId(authentication.getName())
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        return ResponseEntity.ok(Map.of(
                "loginId", user.getLoginId(),
                "name", user.getName(),
                "department", user.getDepartment(),
                "email", user.getEmail(),
                "role", user.getRole().name()
        ));
    }

    @PatchMapping("/users/me")
    @Transactional
    public ResponseEntity<?> updateMyInfo(
            Authentication authentication,
            @RequestBody Map<String, String> request) {
        User user = userRepository.findByLoginId(authentication.getName())
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        String department = request.get("department");
        if (department != null && !department.isBlank()) {
            user.updateDepartment(department.trim());
        }

        String newPassword = request.get("password");
        if (newPassword != null && !newPassword.isBlank()) {
            user.updatePassword(passwordEncoder.encode(newPassword));
        }

        return ResponseEntity.ok(Map.of(
                "message", "내 정보가 수정되었습니다.",
                "loginId", user.getLoginId(),
                "name", user.getName(),
                "department", user.getDepartment(),
                "email", user.getEmail(),
                "role", user.getRole().name()
        ));
    }

    @GetMapping("/admin/test")
    public ResponseEntity<?> adminOnly() {
        return ResponseEntity.ok(Map.of("message", "관리자 전용 API 접근 성공"));
    }
}
