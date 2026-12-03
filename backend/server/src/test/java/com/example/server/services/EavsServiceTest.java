package com.example.server.services;

import com.example.server.dtos.CvapPctDTO;
import com.example.server.dtos.EquipmentStateDTO;
import com.example.server.dtos.USEquipmentViewDTO;
import com.example.server.models.Eavs;
import com.example.server.repositories.EavsRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EavsServiceTest {

    @Mock
    private EavsRepository eavsRepository;

    @Mock
    private CDcvapService cdcvapService;

    @InjectMocks
    private EavsService eavsService;

    private static Eavs row(String stateFips, String abbr, Eavs.Other other) {
        Eavs row = new Eavs();
        ReflectionTestUtils.setField(row, "stateFips", stateFips);
        ReflectionTestUtils.setField(row, "state_abbr", abbr);
        ReflectionTestUtils.setField(row, "other", other);
        return row;
    }

    private static Eavs.Other other(double dreNo, double dreWith, double bmd, double scanner) {
        Eavs.Other other = new Eavs.Other();
        other.dre_no_vvpat_total = dreNo;
        other.dre_with_vvpat_total = dreWith;
        other.bmd_total = bmd;
        other.scanner_total = scanner;
        return other;
    }

    @Test
    void getEquipmentInfo_toleratesDocumentsWithoutOtherSubdocument() {
        // Regression for the NPE that made /api/eavs/equipment/{year} fail with a 500.
        Eavs withoutOther = row("10", "DE", null);
        Eavs withOther = row("45", "SC", other(1.0, 2.0, 3.0, 4.0));

        when(eavsRepository.findByYear(2024)).thenReturn(List.of(withoutOther, withOther));

        USEquipmentViewDTO view = eavsService.getEquipmentInfo(2024);

        assertThat(view.year()).isEqualTo(2024);
        assertThat(view.states()).hasSize(2);

        EquipmentStateDTO delaware = view.states().stream()
                .filter(s -> "10".equals(s.state_fips()))
                .findFirst()
                .orElseThrow();
        assertThat(delaware.dre_no_vvpat_total()).isZero();
        assertThat(delaware.dre_with_vvpat_total()).isZero();
        assertThat(delaware.bmd_total()).isZero();
        assertThat(delaware.scanner_total()).isZero();

        EquipmentStateDTO carolina = view.states().stream()
                .filter(s -> "45".equals(s.state_fips()))
                .findFirst()
                .orElseThrow();
        assertThat(carolina.state_abbr()).isEqualTo("SC");
        assertThat(carolina.dre_no_vvpat_total()).isEqualTo(1.0);
        assertThat(carolina.dre_with_vvpat_total()).isEqualTo(2.0);
        assertThat(carolina.bmd_total()).isEqualTo(3.0);
        assertThat(carolina.scanner_total()).isEqualTo(4.0);
    }

    @Test
    void getEquipmentInfo_sumsUnitsOfTheSameState() {
        when(eavsRepository.findByYear(2024)).thenReturn(List.of(
                row("45", "SC", other(1.0, 0.0, 0.0, 0.0)),
                row("45", "SC", other(2.0, 0.0, 0.0, 0.0)),
                row("10", "DE", other(0.0, 0.0, 0.0, 5.0))
        ));

        USEquipmentViewDTO view = eavsService.getEquipmentInfo(2024);

        assertThat(view.states()).hasSize(2);
        assertThat(view.states().get(0).state_fips()).isEqualTo("10");
        assertThat(view.states().get(1).state_fips()).isEqualTo("45");
        assertThat(view.states().get(1).dre_no_vvpat_total()).isEqualTo(3.0);
    }

    @Test
    void getCvapEligibilityPct_returnsNullForStatesWithoutDetailedData() {
        CvapPctDTO dto = eavsService.getCvapEligibilityPct("06", "California");

        assertThat(dto.cvapEligiblePct()).isNull();
        verifyNoInteractions(eavsRepository, cdcvapService);
    }
}
