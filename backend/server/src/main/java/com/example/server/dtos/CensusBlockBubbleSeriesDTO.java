package com.example.server.dtos;

import java.util.List;

/**
 * Compact wire format for the census-block bubbles: one array of latitudes, one of longitudes,
 * and one character per point ("R", "D" or "U"). The object-per-block form serialised to 10.9 MB
 * for 105,676 blocks; this carries the same points in about 2 MB. The two coordinate arrays and
 * the party string are always the same length.
 */
public record CensusBlockBubbleSeriesDTO(
        String parties,
        List<Double> lat,
        List<Double> lon
) {}
