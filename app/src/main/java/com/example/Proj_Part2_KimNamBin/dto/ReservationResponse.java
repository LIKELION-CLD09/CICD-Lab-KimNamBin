package com.example.Proj_Part2_KimNamBin.dto;

import com.example.Proj_Part2_KimNamBin.common.ReservationStatus;
import com.example.Proj_Part2_KimNamBin.common.ResourceType;
import com.example.Proj_Part2_KimNamBin.domain.Reservation;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class ReservationResponse {
    private Long id;
    private Long userId;
    private String userName;
    private Long resourceId;
    private String resourceName;
    private ResourceType resourceType;
    private LocalDateTime startTime;
    private LocalDateTime endTime;
    private String purpose;
    private ReservationStatus status;
    private String rejectReason;
    private LocalDateTime createdAt;

    public static ReservationResponse from(Reservation reservation) {
        return ReservationResponse.builder()
                .id(reservation.getId())
                .userId(reservation.getUser().getId())
                .userName(reservation.getUser().getName())
                .resourceId(reservation.getResource().getId())
                .resourceName(reservation.getResource().getName())
                .resourceType(reservation.getResource().getType())
                .startTime(reservation.getStartTime())
                .endTime(reservation.getEndTime())
                .purpose(reservation.getPurpose())
                .status(reservation.getStatus())
                .rejectReason(reservation.getRejectReason())
                .createdAt(reservation.getCreatedAt())
                .build();
    }
}
