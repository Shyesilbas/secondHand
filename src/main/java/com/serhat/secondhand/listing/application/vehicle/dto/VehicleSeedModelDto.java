package com.serhat.secondhand.listing.application.vehicle.dto;

import lombok.Data;
import java.util.List;

/** One model in a vehicle model file; its brand and type come from the {@code brands.json} entry naming the file. */
@Data
public class VehicleSeedModelDto {
    private String name;
    private List<String> supportedBodyTypes;
    private List<VehicleGenerationDto> generations;
}
