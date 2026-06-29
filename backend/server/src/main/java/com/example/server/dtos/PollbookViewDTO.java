package com.example.server.dtos;

import java.util.List;

public record PollbookViewDTO(
        PollbookDeletionDTO summary,
        List<CountyPollbookDeletionDTO> counties
) {}
