package com.example.Proj_Part2_KimNamBin.dto;

import com.example.Proj_Part2_KimNamBin.common.ResourceStatus;
import com.example.Proj_Part2_KimNamBin.common.ResourceType;
import com.example.Proj_Part2_KimNamBin.domain.Resource;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class ResourceResponse {
    private Long id;
    private String name;
    private ResourceType type;
    private String description;
    private String location;
    private ResourceStatus status;
    private boolean approvalRequired;
    private String modelName;
    private String serialNumber;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private Integer capacity;

    public static ResourceResponse from(Resource resource) {
        return ResourceResponse.builder()
                .id(resource.getId())
                .name(resource.getName())
                .type(resource.getType())
                .description(resource.getDescription())
                .location(resource.getLocation())
                .status(resource.getStatus())
                .approvalRequired(resource.isApprovalRequired())
                .modelName(resource.getModelName())
                .serialNumber(resource.getSerialNumber())
                .createdAt(resource.getCreatedAt())
                .updatedAt(resource.getUpdatedAt())
                .capacity(resource.getCapacity())
                .build();
    }
}
