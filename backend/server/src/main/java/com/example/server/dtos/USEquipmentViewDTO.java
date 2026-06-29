package com.example.server.dtos;
import java.util.List;

public record USEquipmentViewDTO (
    Integer year,
    List<EquipmentStateDTO> states
) {}
