package com.example.Proj_Part2_KimNamBin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Getter
@NoArgsConstructor
public class ReservationRequest {

    @NotNull(message = "예약할 자원 ID는 필수입니다.")
    @Positive(message = "자원 ID는 1 이상의 양수여야 합니다.")
    private Long resourceId;

    @NotNull(message = "예약 시작 시각은 필수입니다.")
    private LocalDateTime startTime;

    @NotNull(message = "예약 종료 시각은 필수입니다.")
    private LocalDateTime endTime;

    @NotBlank(message = "사용 목적은 필수입니다.")
    @Size(max = 255, message = "사용 목적은 255자 이하로 입력해 주세요.")
    private String purpose;
}
