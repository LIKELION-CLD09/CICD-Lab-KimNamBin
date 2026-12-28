package com.example.Proj_Part2_KimNamBin.dto;

import com.example.Proj_Part2_KimNamBin.common.ResourceStatus;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class ResourceStatusRequest {

    @NotNull(message = "변경할 자원 상태는 필수입니다.")
    private ResourceStatus status;
}
