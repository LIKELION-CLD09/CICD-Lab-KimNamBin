package com.example.Proj_Part2_KimNamBin.controller;

import com.example.Proj_Part2_KimNamBin.common.ResourceStatus;
import com.example.Proj_Part2_KimNamBin.common.ResourceType;
import com.example.Proj_Part2_KimNamBin.dto.ResourceRequest;
import com.example.Proj_Part2_KimNamBin.dto.ResourceResponse;
import com.example.Proj_Part2_KimNamBin.dto.ResourceStatusRequest;
import com.example.Proj_Part2_KimNamBin.service.ResourceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ResourceController {

    private final ResourceService resourceService;

    @GetMapping("/resources")
    public ResponseEntity<List<ResourceResponse>> getResources(
            @RequestParam(required = false) ResourceType type,
            @RequestParam(required = false) ResourceStatus status,
            @RequestParam(required = false) Integer minCapacity,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(resourceService.getResources(type, status, minCapacity, keyword));
    }

    @GetMapping("/resources/{id}")
    public ResponseEntity<ResourceResponse> getResource(@PathVariable Long id) {
        return ResponseEntity.ok(resourceService.getResource(id));
    }

    @PostMapping("/admin/resources")
    public ResponseEntity<ResourceResponse> createResource(@Valid @RequestBody ResourceRequest request) {
        ResourceResponse response = resourceService.createResource(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/admin/resources/{id}")
    public ResponseEntity<ResourceResponse> updateResource(
            @PathVariable Long id,
            @Valid @RequestBody ResourceRequest request) {
        return ResponseEntity.ok(resourceService.updateResource(id, request));
    }

    @PatchMapping("/admin/resources/{id}/status")
    public ResponseEntity<ResourceResponse> changeStatus(
            @PathVariable Long id,
            @Valid @RequestBody ResourceStatusRequest request) {
        return ResponseEntity.ok(resourceService.changeStatus(id, request.getStatus()));
    }

    @DeleteMapping("/admin/resources/{id}")
    public ResponseEntity<Void> deleteResource(@PathVariable Long id) {
        resourceService.deleteResource(id);
        return ResponseEntity.noContent().build();
    }
}
