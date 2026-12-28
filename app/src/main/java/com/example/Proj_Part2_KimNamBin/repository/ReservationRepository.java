package com.example.Proj_Part2_KimNamBin.repository;

import com.example.Proj_Part2_KimNamBin.common.ReservationStatus;
import com.example.Proj_Part2_KimNamBin.domain.Reservation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    boolean existsByResourceIdAndStatusNotIn(Long resourceId, Collection<ReservationStatus> excludedStatuses);

    @Query("""
            SELECT COUNT(r) > 0
            FROM Reservation r
            WHERE r.resource.id = :resourceId
              AND r.status IN :statuses
              AND r.startTime < :endTime
              AND r.endTime > :startTime
            """)
    boolean existsOverlappingReservation(
            @Param("resourceId") Long resourceId,
            @Param("startTime") LocalDateTime startTime,
            @Param("endTime") LocalDateTime endTime,
            @Param("statuses") Collection<ReservationStatus> statuses
    );

    @Query(
            value = """
                    SELECT r FROM Reservation r
                    JOIN FETCH r.user u
                    JOIN FETCH r.resource res
                    WHERE (:loginId IS NULL OR u.loginId = :loginId)
                      AND (:status IS NULL OR r.status = :status)
                      AND (:resourceId IS NULL OR res.id = :resourceId)
                      AND (:startFrom IS NULL OR r.endTime >= :startFrom)
                      AND (:endTo IS NULL OR r.startTime <= :endTo)
                    """,
            countQuery = """
                    SELECT COUNT(r) FROM Reservation r
                    WHERE (:loginId IS NULL OR r.user.loginId = :loginId)
                      AND (:status IS NULL OR r.status = :status)
                      AND (:resourceId IS NULL OR r.resource.id = :resourceId)
                      AND (:startFrom IS NULL OR r.endTime >= :startFrom)
                      AND (:endTo IS NULL OR r.startTime <= :endTo)
                    """
    )
    Page<Reservation> searchReservations(
            @Param("loginId") String loginId,
            @Param("status") ReservationStatus status,
            @Param("resourceId") Long resourceId,
            @Param("startFrom") LocalDateTime startFrom,
            @Param("endTo") LocalDateTime endTo,
            Pageable pageable
    );

    List<Reservation> findAllByUserIdOrderByCreatedAtDesc(Long userId);

    List<Reservation> findAllByOrderByCreatedAtDesc();
}
