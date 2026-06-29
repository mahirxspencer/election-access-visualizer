package com.example.server.dtos;

public record VoterRegCountyAggDTO(
        String county,
        long registered_total,
        long democratic,
        long republican,
        long unaffiliated
) {}

