package com.example.Proj_Part2_KimNamBin.controller;

import com.example.Proj_Part2_KimNamBin.common.ReservationStatus;
import com.example.Proj_Part2_KimNamBin.dto.ReservationRejectRequest;
import com.example.Proj_Part2_KimNamBin.dto.ReservationRequest;
import com.example.Proj_Part2_KimNamBin.dto.ReservationResponse;
import com.example.Proj_Part2_KimNamBin.service.ReservationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.data.domain.PageRequest;
import java.util.List;
import java.util.Map;

import java.time.LocalDateTime;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ReservationController {

    private final ReservationService reservationService;

    @PostMapping("/reservations")
    public ResponseEntity<ReservationResponse> createReservation(
            @Valid @RequestBody ReservationRequest request,
            Authentication authentication) {
        ReservationResponse response = reservationService.createReservation(authentication.getName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/reservations/my")
    public ResponseEntity<Page<ReservationResponse>> getMyReservations(
            Authentication authentication,
            @RequestParam(required = false) ReservationStatus status,
            @RequestParam(required = false) Long resourceId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime startFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime endTo,
            @ParameterObject @PageableDefault(size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(
                reservationService.getMyReservations(authentication.getName(), status, resourceId, startFrom, endTo, pageable)
        );
    }

    @GetMapping("/reservations/{id}")
    public ResponseEntity<ReservationResponse> getMyReservationDetail(
            @PathVariable Long id,
            Authentication authentication) {
        return ResponseEntity.ok(reservationService.getMyReservationDetail(authentication.getName(), id));
    }

    @PatchMapping("/reservations/{id}/cancel")
    public ResponseEntity<ReservationResponse> cancelMyReservation(
            @PathVariable Long id,
            Authentication authentication) {
        return ResponseEntity.ok(reservationService.cancelMyReservation(authentication.getName(), id));
    }

    @GetMapping("/reservations/occupied")
    public ResponseEntity<List> getOccupiedSlots(
            @RequestParam(required = false) Long resourceId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime startFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime endTo) {

        Page<ReservationResponse> page = reservationService.getAllReservations(
                null,
                resourceId,
                startFrom,
                endTo,
                PageRequest.of(0, 500, Sort.by("startTime").ascending())
        );

        List result = page.getContent().stream()
                .filter(r -> r.getStatus() == ReservationStatus.CONFIRMED
                        || r.getStatus() == ReservationStatus.IN_USE
                        || r.getStatus() == ReservationStatus.PENDING)
                .map(r -> Map.<String, Object>of(
                        "id", r.getId(),
                        "resourceId", r.getResourceId(),
                        "startTime", r.getStartTime(),
                        "endTime", r.getEndTime(),
                        "status", r.getStatus()
                ))
                .toList();

        return ResponseEntity.ok(result);
    }

    @GetMapping("/admin/reservations")
    public ResponseEntity<Page<ReservationResponse>> getAllReservations(
            @RequestParam(required = false) ReservationStatus status,
            @RequestParam(required = false) Long resourceId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime startFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime endTo,
            @ParameterObject @PageableDefault(size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(
                reservationService.getAllReservations(status, resourceId, startFrom, endTo, pageable)
        );
    }

    @PatchMapping("/admin/reservations/{id}/approve")
    public ResponseEntity<ReservationResponse> approveReservation(@PathVariable Long id) {
        return ResponseEntity.ok(reservationService.approveReservation(id));
    }

    @PatchMapping("/admin/reservations/{id}/reject")
    public ResponseEntity<ReservationResponse> rejectReservation(
            @PathVariable Long id,
            @Valid @RequestBody ReservationRejectRequest request) {
        return ResponseEntity.ok(reservationService.rejectReservation(id, request.getRejectReason()));
    }

    @PatchMapping("/admin/reservations/{id}/start-use")
    public ResponseEntity<ReservationResponse> startUseReservation(@PathVariable Long id) {
        return ResponseEntity.ok(reservationService.startUseReservation(id));
    }

    @PatchMapping("/admin/reservations/{id}/complete")
    public ResponseEntity<ReservationResponse> completeReservation(@PathVariable Long id) {
        return ResponseEntity.ok(reservationService.completeReservation(id));
    }

    @PatchMapping("/admin/reservations/{id}/no-show")
    public ResponseEntity<ReservationResponse> markNoShowReservation(@PathVariable Long id) {
        return ResponseEntity.ok(reservationService.markNoShowReservation(id));
    }
}
