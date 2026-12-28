package com.example.Proj_Part2_KimNamBin.common;

import com.example.Proj_Part2_KimNamBin.domain.User;
import com.example.Proj_Part2_KimNamBin.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        if (!userRepository.existsByLoginId("admin")) {
            userRepository.save(User.builder()
                    .loginId("admin")
                    .password(passwordEncoder.encode("1234"))
                    .name("관리자")
                    .department("총무팀")
                    .email("admin@likelion.com")
                    .role(Role.ADMIN)
                    .build());
        }

        if (!userRepository.existsByLoginId("user1")) {
            userRepository.save(User.builder()
                    .loginId("user1")
                    .password(passwordEncoder.encode("1234"))
                    .name("Elon Musk")
                    .department("개발팀")
                    .email("user1@gmail.com")
                    .role(Role.USER)
                    .build());
        }

        if (!userRepository.existsByLoginId("user2")) {
            userRepository.save(User.builder()
                    .loginId("user2")
                    .password(passwordEncoder.encode("1234"))
                    .name("Sam Altman")
                    .department("기획팀")
                    .email("user2@naver.com")
                    .role(Role.USER)
                    .build());
        }
    }
}
