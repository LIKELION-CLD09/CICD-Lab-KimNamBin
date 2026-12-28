package com.example.Proj_Part2_KimNamBin.domain;

import com.example.Proj_Part2_KimNamBin.common.ReservationStatus;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "reservations")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class Reservation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "resource_id", nullable = false)
    private Resource resource;

    @Column(name = "start_time", nullable = false)
    private LocalDateTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalDateTime endTime;

    @Column(nullable = false, length = 255)
    private String purpose;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ReservationStatus status = ReservationStatus.CONFIRMED;

    @Column(name = "reject_reason", length = 255)
    private String rejectReason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public void cancel() {
        if (this.status != ReservationStatus.PENDING && this.status != ReservationStatus.CONFIRMED) {
            throw new IllegalStateException("승인 대기 또는 예약 확정 상태에서만 취소할 수 있습니다.");
        }
        if (!LocalDateTime.now().isBefore(this.startTime)) {
            throw new IllegalStateException("이미 이용이 시작되었거나 지난 예약은 취소할 수 없습니다.");
        }
        this.status = ReservationStatus.CANCELLED;
    }

    public void approve() {
        if (this.status != ReservationStatus.PENDING) {
            throw new IllegalStateException("승인 대기(PENDING) 상태의 예약만 승인할 수 있습니다.");
        }
        this.status = ReservationStatus.CONFIRMED;
    }

    public void reject(String rejectReason) {
        if (this.status != ReservationStatus.PENDING) {
            throw new IllegalStateException("승인 대기(PENDING) 상태의 예약만 반려할 수 있습니다.");
        }
        if (rejectReason == null || rejectReason.isBlank()) {
            throw new IllegalArgumentException("반려 사유는 필수입니다.");
        }
        this.status = ReservationStatus.REJECTED;
        this.rejectReason = rejectReason;
    }

    public void startUse() {
        if (this.status != ReservationStatus.CONFIRMED) {
            throw new IllegalStateException("예약 확정(CONFIRMED) 상태에서만 대여(이용) 시작 처리할 수 있습니다.");
        }
        this.status = ReservationStatus.IN_USE;
    }

    public void complete() {
        if (this.status != ReservationStatus.IN_USE) {
            throw new IllegalStateException("대여 중(IN_USE) 상태의 예약만 반납 완료 처리할 수 있습니다.");
        }
        this.status = ReservationStatus.COMPLETED;
    }

    public void markNoShow() {
        if (this.status != ReservationStatus.CONFIRMED) {
            throw new IllegalStateException("예약 확정(CONFIRMED) 상태의 예약만 노쇼 처리할 수 있습니다.");
        }
        this.status = ReservationStatus.NO_SHOW;
    }

}
