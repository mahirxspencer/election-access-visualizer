package com.example.server.services;

import com.example.server.dtos.CensusBlockBubbleDTO;
import com.example.server.dtos.CensusBlockBubbleSeriesDTO;
import com.example.server.dtos.PagedVoterNamesDTO;
import com.example.server.dtos.VoterNameDTO;
import com.example.server.dtos.VoterRegCountyAggDTO;
import com.example.server.dtos.VoterRegCountyDTO;
import com.example.server.models.Voter;
import com.example.server.repositories.VoterRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class VoterServiceTest {

    @Mock
    private VoterRepository voterRepository;

    @InjectMocks
    private VoterService voterService;

    private static Voter voter(String name, String party) {
        return new Voter(name, party, "Adair", "04001", null);
    }

    @Test
    void getVoterRegByCounty_derivesStatewideTotalFromRowsWithoutCountingAgain() {
        when(voterRepository.aggregateByCounty()).thenReturn(List.of(
                new VoterRegCountyAggDTO("Adair", 40, 10, 20, 5),
                new VoterRegCountyAggDTO("Beaver", 60, 30, 20, 5)
        ));

        List<VoterRegCountyDTO> rows = voterService.getVoterRegByCounty();

        // 40/100 and 60/100: the total comes from the rows, so no count() over 2M docs is issued.
        assertThat(rows).extracting(VoterRegCountyDTO::percent_registered).containsExactly(40.0, 60.0);
        assertThat(rows).extracting(VoterRegCountyDTO::other).containsExactly(5L, 5L);
        verify(voterRepository, never()).count();
    }

    @Test
    void getVoterRegByCounty_isComputedOncePerProcess() {
        when(voterRepository.aggregateByCounty()).thenReturn(List.of(
                new VoterRegCountyAggDTO("Adair", 10, 4, 4, 2)
        ));

        voterService.getVoterRegByCounty();
        voterService.getVoterRegByCounty();

        verify(voterRepository, times(1)).aggregateByCounty();
    }

    @Test
    void getCensusBlockBubbleSeries_encodesPartiesAndRoundsCoordinates() {
        when(voterRepository.getCensusBlockBubbles()).thenReturn(List.of(
                new CensusBlockBubbleDTO("401099800001000", "R", -97.123456789, 35.987654321),
                new CensusBlockBubbleDTO("401099800001001", "D", -96.5, 36.25),
                new CensusBlockBubbleDTO("401099800001002", "I", -95.0, 34.0),
                // A block without geometry cannot be drawn, so it must not reach the wire.
                new CensusBlockBubbleDTO("401099800001003", "R", null, 35.0)
        ));

        CensusBlockBubbleSeriesDTO series = voterService.getCensusBlockBubbleSeries();

        assertThat(series.parties()).isEqualTo("RDU");
        assertThat(series.lat()).containsExactly(35.98765, 36.25, 34.0);
        assertThat(series.lon()).containsExactly(-97.12346, -96.5, -95.0);
    }

    @Test
    void getRegisteredVoters_rejectsPartyOtherThanDemOrRep() {
        assertThatThrownBy(() -> voterService.getRegisteredVoters("Adair", "Whig", 0, 10))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("party must be Dem or Rep");
    }

    @Test
    void getRegisteredVoters_rejectsNegativePage() {
        assertThatThrownBy(() -> voterService.getRegisteredVoters("Adair", null, -1, 10))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("page");
    }

    @Test
    void getRegisteredVoters_rejectsZeroPageSize() {
        assertThatThrownBy(() -> voterService.getRegisteredVoters("Adair", null, 0, 0))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("size");
    }

    @Test
    void getRegisteredVoters_rejectsOversizedPageSize() {
        assertThatThrownBy(() -> voterService.getRegisteredVoters("Adair", null, 0, 100_000))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("size must be between 1 and 200");
    }

    @Test
    void getRegisteredVoters_returnsNamesAndPageMetadata() {
        Page<Voter> result = new PageImpl<>(
                List.of(voter("Ada Lovelace", "Dem")),
                PageRequest.of(0, 10),
                42
        );
        when(voterRepository.findByCounty("Adair", PageRequest.of(0, 10))).thenReturn(result);

        PagedVoterNamesDTO dto = voterService.getRegisteredVoters("Adair", "  ", 0, 10);

        assertThat(dto.party()).isNull();
        assertThat(dto.totalElements()).isEqualTo(42);
        assertThat(dto.totalPages()).isEqualTo(5);
        assertThat(dto.voters()).extracting(VoterNameDTO::name).containsExactly("Ada Lovelace");
    }

    @Test
    void getRegisteredVoters_filtersByPartyWhenGiven() {
        Page<Voter> result = new PageImpl<>(
                List.of(voter("Grace Hopper", "Rep")),
                PageRequest.of(0, 10),
                1
        );
        when(voterRepository.findByCountyAndParty("Adair", "Rep", PageRequest.of(0, 10))).thenReturn(result);

        PagedVoterNamesDTO dto = voterService.getRegisteredVoters("Adair", " Rep ", 0, 10);

        assertThat(dto.party()).isEqualTo("Rep");
        assertThat(dto.voters()).extracting(VoterNameDTO::name).containsExactly("Grace Hopper");
    }
}
