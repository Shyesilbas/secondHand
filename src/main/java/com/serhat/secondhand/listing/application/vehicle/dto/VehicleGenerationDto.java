package com.serhat.secondhand.listing.application.vehicle.dto;

import lombok.Data;
import java.util.List;

@Data
public class VehicleGenerationDto {
    private String name;
    private Integer startYear;
    private Integer endYear;
    private String bodyType;
    private String doors;
    private String seatCount;
    private Boolean facelift;
    private List<VehicleVersionDto> versions;
    private List<String> trims;
}
