package com.example.server.services;

import com.example.server.dtos.CensusBlockBubbleSeriesDTO;
import com.example.server.dtos.VoterRegCountyDTO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class VoterCacheWarmupTest {

    @Mock
    private VoterService voterService;

    @InjectMocks
    private VoterCacheWarmup warmup;

    @Test
    void warm_fillsBothCaches() {
        when(voterService.getVoterRegByCounty()).thenReturn(List.of(
                new VoterRegCountyDTO("Adair", 10, 4, 4, 2, 2, 10.0)));
        when(voterService.getCensusBlockBubbleSeries()).thenReturn(
                new CensusBlockBubbleSeriesDTO("RDU", List.of(35.0), List.of(-97.0)));

        warmup.warm();

        verify(voterService).getVoterRegByCounty();
        verify(voterService).getCensusBlockBubbleSeries();
    }

    @Test
    void warm_stillFillsBubblesWhenTheCountyViewFails() {
        when(voterService.getVoterRegByCounty()).thenThrow(new IllegalStateException("connection refused"));
        when(voterService.getCensusBlockBubbleSeries()).thenReturn(
                new CensusBlockBubbleSeriesDTO("R", List.of(35.0), List.of(-97.0)));

        assertThatCode(() -> warmup.warm()).doesNotThrowAnyException();

        verify(voterService).getCensusBlockBubbleSeries();
    }

    @Test
    void warm_swallowsAFailureToFillTheBubbleCache() {
        when(voterService.getVoterRegByCounty()).thenReturn(List.of());
        when(voterService.getCensusBlockBubbleSeries()).thenThrow(new IllegalStateException("connection refused"));

        assertThatCode(() -> warmup.warm()).doesNotThrowAnyException();

        verify(voterService).getVoterRegByCounty();
    }
}
