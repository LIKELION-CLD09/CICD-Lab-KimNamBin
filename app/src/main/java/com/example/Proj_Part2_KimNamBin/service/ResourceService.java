package com.example.Proj_Part2_KimNamBin.service;

import com.example.Proj_Part2_KimNamBin.common.ReservationStatus;
import com.example.Proj_Part2_KimNamBin.common.ResourceStatus;
import com.example.Proj_Part2_KimNamBin.common.ResourceType;
import com.example.Proj_Part2_KimNamBin.domain.Resource;
import com.example.Proj_Part2_KimNamBin.dto.ResourceRequest;
import com.example.Proj_Part2_KimNamBin.dto.ResourceResponse;
import com.example.Proj_Part2_KimNamBin.repository.ReservationRepository;
import com.example.Proj_Part2_KimNamBin.repository.ResourceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.NoSuchElementException;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ResourceService {

    private final ResourceRepository resourceRepository;
    private final ReservationRepository reservationRepository;

    private static final List<ReservationStatus> INACTIVE_RESERVATION_STATUSES = List.of(
            ReservationStatus.COMPLETED,
            ReservationStatus.CANCELLED,
            ReservationStatus.REJECTED,
            ReservationStatus.NO_SHOW
    );

    @Transactional
    public ResourceResponse createResource(ResourceRequest request) {
        boolean approvalRequired = request.getApprovalRequired() != null
                ? request.getApprovalRequired()
                : request.getType() == ResourceType.EQUIPMENT;

        Resource resource = Resource.builder()
                .name(request.getName())
                .type(request.getType())
                .description(request.getDescription())
                .location(request.getLocation())
                .modelName(request.getModelName())
                .serialNumber(request.getSerialNumber())
                .capacity(request.getCapacity())
                .approvalRequired(approvalRequired)
                .status(ResourceStatus.AVAILABLE)
                .isDeleted(false)
                .build();

        return ResourceResponse.from(resourceRepository.save(resource));
    }

    public List<ResourceResponse> getResources(
            ResourceType type, ResourceStatus status, Integer minCapacity, String keyword) {
        return resourceRepository.searchResources(type, status, minCapacity, keyword)
                .stream()
                .map(ResourceResponse::from)
                .toList();
    }

    public ResourceResponse getResource(Long id) {
        Resource resource = findActiveResource(id);
        return ResourceResponse.from(resource);
    }

    @Transactional
    public ResourceResponse updateResource(Long id, ResourceRequest request) {
        Resource resource = findActiveResource(id);
        boolean approvalRequired = request.getApprovalRequired() != null
                ? request.getApprovalRequired()
                : resource.isApprovalRequired();

        resource.updateInfo(
                request.getName(),
                request.getType(),
                request.getDescription(),
                request.getLocation(),
                request.getModelName(),
                request.getSerialNumber(),
                request.getCapacity(),
                approvalRequired
        );

        return ResourceResponse.from(resource);
    }

    @Transactional
    public ResourceResponse changeStatus(Long id, ResourceStatus newStatus) {
        Resource resource = findActiveResource(id);

        if (newStatus != ResourceStatus.AVAILABLE) {
            validateNoActiveReservations(id);
        }

        resource.changeStatus(newStatus);
        return ResourceResponse.from(resource);
    }

    @Transactional
    public void deleteResource(Long id) {
        Resource resource = findActiveResource(id);
        validateNoActiveReservations(id);
        resource.softDelete();
    }

    private Resource findActiveResource(Long id) {
        return resourceRepository.findByIdAndIsDeletedFalse(id)
                .orElseThrow(() -> new NoSuchElementException("존재하지 않거나 삭제된 자원입니다."));
    }

    private void validateNoActiveReservations(Long resourceId) {
        boolean hasActive = reservationRepository.existsByResourceIdAndStatusNotIn(
                resourceId, INACTIVE_RESERVATION_STATUSES
        );
        if (hasActive) {
            throw new IllegalStateException("진행 중이거나 예정된 예약이 남아 있어 상태를 변경하거나 삭제할 수 없습니다.");
        }
    }
}
