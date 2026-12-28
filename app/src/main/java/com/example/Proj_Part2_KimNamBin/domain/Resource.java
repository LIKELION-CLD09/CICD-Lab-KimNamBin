package com.example.Proj_Part2_KimNamBin.domain;

import com.example.Proj_Part2_KimNamBin.common.ResourceStatus;
import com.example.Proj_Part2_KimNamBin.common.ResourceType;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "resources")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class Resource {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ResourceType type;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, length = 100)
    private String location;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ResourceStatus status = ResourceStatus.AVAILABLE;

    @Builder.Default
    @Column(name = "approval_required", nullable = false)
    private boolean approvalRequired = false;

    @Builder.Default
    @Column(name = "is_deleted", nullable = false)
    private boolean isDeleted = false;

    @Column(name = "model_name", length = 100)
    private String modelName;

    @Column(name = "serial_number", length = 100)
    private String serialNumber;

    @Column
    private Integer capacity;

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

    public void updateInfo(String name, ResourceType type, String description, String location,
                           String modelName, String serialNumber, Integer capacity, boolean approvalRequired) {
        this.name = name;
        this.type = type;
        this.description = description;
        this.location = location;
        this.modelName = modelName;
        this.serialNumber = serialNumber;
        this.capacity = capacity;
        this.approvalRequired = approvalRequired;
    }


    public void changeStatus(ResourceStatus status) {
        this.status = status;
    }

    public void softDelete() {
        this.isDeleted = true;
        this.status = ResourceStatus.UNAVAILABLE;
    }
}
