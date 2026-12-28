package com.example.Proj_Part2_KimNamBin.service;

import com.example.Proj_Part2_KimNamBin.common.Role;
import com.example.Proj_Part2_KimNamBin.domain.User;
import com.example.Proj_Part2_KimNamBin.dto.SignupRequest;
import com.example.Proj_Part2_KimNamBin.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public void signup(SignupRequest request) {
        if (userRepository.existsByLoginId(request.getLoginId())) {
            throw new IllegalArgumentException("이미 사용 중인 아이디입니다.");
        }

        User user = User.builder()
                .loginId(request.getLoginId())
                .password(passwordEncoder.encode(request.getPassword()))
                .name(request.getName())
                .department(request.getDepartment())
                .email(request.getEmail())
                .role(Role.USER)
                .build();

        userRepository.save(user);
    }
}
