package com.example.Proj_Part2_KimNamBin.dto;

import com.example.Proj_Part2_KimNamBin.common.ResourceType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class ResourceRequest {

    @NotBlank(message = "자원 이름은 필수입니다.")
    @Size(max = 100, message = "자원 이름은 100자 이하로 입력해 주세요.")
    private String name;

    @NotNull(message = "자원 유형(MEETING_ROOM 또는 EQUIPMENT)은 필수입니다.")
    private ResourceType type;

    @Size(max = 500, message = "설명은 500자 이하로 입력해 주세요.")
    private String description;

    @NotBlank(message = "자원 위치는 필수입니다.")
    @Size(max = 100, message = "위치는 100자 이하로 입력해 주세요.")
    private String location;

    @Size(max = 100, message = "모델명은 100자 이하로 입력해 주세요.")
    private String modelName;

    @Size(max = 100, message = "일련번호는 100자 이하로 입력해 주세요.")
    private String serialNumber;

    @NotNull(message = "관리자 승인 필요 여부는 필수입니다.")
    private Boolean approvalRequired;

    @Positive(message = "수용 인원은 1명 이상이어야 합니다.")
    private Integer capacity;
}
