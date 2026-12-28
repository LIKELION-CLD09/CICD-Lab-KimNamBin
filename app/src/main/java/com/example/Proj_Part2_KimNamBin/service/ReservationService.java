package com.example.Proj_Part2_KimNamBin.service;

import com.example.Proj_Part2_KimNamBin.common.ReservationStatus;
import com.example.Proj_Part2_KimNamBin.common.ResourceStatus;
import com.example.Proj_Part2_KimNamBin.domain.Reservation;
import com.example.Proj_Part2_KimNamBin.domain.Resource;
import com.example.Proj_Part2_KimNamBin.domain.User;
import com.example.Proj_Part2_KimNamBin.dto.ReservationRequest;
import com.example.Proj_Part2_KimNamBin.dto.ReservationResponse;
import com.example.Proj_Part2_KimNamBin.repository.ReservationRepository;
import com.example.Proj_Part2_KimNamBin.repository.ResourceRepository;
import com.example.Proj_Part2_KimNamBin.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.NoSuchElementException;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReservationService {

    private final ReservationRepository reservationRepository;
    private final ResourceRepository resourceRepository;
    private final UserRepository userRepository;

    private static final List<ReservationStatus> ACTIVE_RESERVATION_STATUSES = List.of(
            ReservationStatus.PENDING,
            ReservationStatus.CONFIRMED,
            ReservationStatus.IN_USE
    );

    @Transactional
    public ReservationResponse createReservation(String loginId, ReservationRequest request) {
        validateTime(request.getStartTime(), request.getEndTime());

        if (request.getResourceId() == null) {
            throw new IllegalArgumentException("예약할 자원 ID는 필수입니다.");
        }
        if (request.getPurpose() == null || request.getPurpose().isBlank()) {
            throw new IllegalArgumentException("사용 목적은 필수입니다.");
        }

        User user = findUserByLoginId(loginId);

        Resource resource = resourceRepository.findByIdWithLock(request.getResourceId())
                .orElseThrow(() -> new NoSuchElementException("존재하지 않는 자원입니다."));

        if (resource.isDeleted() || resource.getStatus() != ResourceStatus.AVAILABLE) {
            throw new IllegalArgumentException("현재 예약할 수 없는 상태의 자원입니다. (점검중, 사용불가 또는 삭제됨)");
        }

        boolean isOverlapped = reservationRepository.existsOverlappingReservation(
                resource.getId(),
                request.getStartTime(),
                request.getEndTime(),
                ACTIVE_RESERVATION_STATUSES
        );

        if (isOverlapped) {
            throw new IllegalStateException("선택한 시간대에 이미 예약이 존재합니다.");
        }

        ReservationStatus initialStatus = resource.isApprovalRequired()
                ? ReservationStatus.PENDING
                : ReservationStatus.CONFIRMED;

        Reservation reservation = Reservation.builder()
                .user(user)
                .resource(resource)
                .startTime(request.getStartTime())
                .endTime(request.getEndTime())
                .purpose(request.getPurpose())
                .status(initialStatus)
                .build();

        return ReservationResponse.from(reservationRepository.save(reservation));
    }

    public Page<ReservationResponse> getMyReservations(
            String loginId, ReservationStatus status, Long resourceId,
            LocalDateTime startFrom, LocalDateTime endTo, Pageable pageable) {
        return reservationRepository
                .searchReservations(loginId, status, resourceId, startFrom, endTo, pageable)
                .map(ReservationResponse::from);
    }

    public ReservationResponse getMyReservationDetail(String loginId, Long reservationId) {
        Reservation reservation = findReservationById(reservationId);
        validateOwner(reservation, loginId);
        return ReservationResponse.from(reservation);
    }

    @Transactional
    public ReservationResponse cancelMyReservation(String loginId, Long reservationId) {
        Reservation reservation = findReservationById(reservationId);
        validateOwner(reservation, loginId);
        reservation.cancel();
        return ReservationResponse.from(reservation);
    }

    public Page<ReservationResponse> getAllReservations(
            ReservationStatus status, Long resourceId,
            LocalDateTime startFrom, LocalDateTime endTo, Pageable pageable) {
        return reservationRepository
                .searchReservations(null, status, resourceId, startFrom, endTo, pageable)
                .map(ReservationResponse::from);
    }

    @Transactional
    public ReservationResponse approveReservation(Long reservationId) {
        Reservation reservation = findReservationById(reservationId);
        reservation.approve();
        return ReservationResponse.from(reservation);
    }

    @Transactional
    public ReservationResponse rejectReservation(Long reservationId, String rejectReason) {
        Reservation reservation = findReservationById(reservationId);
        reservation.reject(rejectReason);
        return ReservationResponse.from(reservation);
    }

    @Transactional
    public ReservationResponse startUseReservation(Long reservationId) {
        Reservation reservation = findReservationById(reservationId);
        reservation.startUse();
        return ReservationResponse.from(reservation);
    }

    @Transactional
    public ReservationResponse completeReservation(Long reservationId) {
        Reservation reservation = findReservationById(reservationId);
        reservation.complete();
        return ReservationResponse.from(reservation);
    }

    @Transactional
    public ReservationResponse markNoShowReservation(Long reservationId) {
        Reservation reservation = findReservationById(reservationId);
        reservation.markNoShow();
        return ReservationResponse.from(reservation);
    }

    private User findUserByLoginId(String loginId) {
        return userRepository.findByLoginId(loginId)
                .orElseThrow(() -> new NoSuchElementException("사용자 정보를 찾을 수 없습니다."));
    }

    private Reservation findReservationById(Long reservationId) {
        return reservationRepository.findById(reservationId)
                .orElseThrow(() -> new NoSuchElementException("존재하지 않는 예약입니다."));
    }

    private void validateOwner(Reservation reservation, String loginId) {
        if (!reservation.getUser().getLoginId().equals(loginId)) {
            throw new AccessDeniedException("본인의 예약만 조회하거나 취소할 수 있습니다.");
        }
    }

    private void validateTime(LocalDateTime startTime, LocalDateTime endTime) {
        if (startTime == null || endTime == null) {
            throw new IllegalArgumentException("시작 시각과 종료 시각은 필수입니다.");
        }
        if (startTime.isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException("과거 시각으로는 예약할 수 없습니다.");
        }
        if (!startTime.isBefore(endTime)) {
            throw new IllegalArgumentException("종료 시각은 시작 시각보다 이후여야 합니다.");
        }
        if (endTime.isAfter(startTime.plusHours(24))) {
            throw new IllegalArgumentException("1회 최대 예약 가능 시간은 24시간입니다.");
        }
    }
}
