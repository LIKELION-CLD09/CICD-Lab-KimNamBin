package com.example.Proj_Part2_KimNamBin.repository;

import com.example.Proj_Part2_KimNamBin.common.ResourceStatus;
import com.example.Proj_Part2_KimNamBin.common.ResourceType;
import com.example.Proj_Part2_KimNamBin.domain.Resource;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ResourceRepository extends JpaRepository<Resource, Long> {

    Optional<Resource> findByIdAndIsDeletedFalse(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Resource r WHERE r.id = :id")
    Optional<Resource> findByIdWithLock(@Param("id") Long id);

    @Query("""
            SELECT r FROM Resource r
            WHERE r.isDeleted = false
              AND (:type IS NULL OR r.type = :type)
              AND (:status IS NULL OR r.status = :status)
              AND (:minCapacity IS NULL OR r.capacity >= :minCapacity)
              AND (:keyword IS NULL OR :keyword = '' OR
                   LOWER(r.name) LIKE LOWER(CONCAT('%', :keyword, '%')) OR
                   LOWER(r.location) LIKE LOWER(CONCAT('%', :keyword, '%')) OR
                   LOWER(COALESCE(r.description, '')) LIKE LOWER(CONCAT('%', :keyword, '%')) OR
                   LOWER(COALESCE(r.modelName, '')) LIKE LOWER(CONCAT('%', :keyword, '%')))
            ORDER BY r.id DESC
            """)
    List<Resource> searchResources(
            @Param("type") ResourceType type,
            @Param("status") ResourceStatus status,
            @Param("minCapacity") Integer minCapacity,
            @Param("keyword") String keyword
    );
}
