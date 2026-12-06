package com.example.server.controllers;

import com.example.server.dtos.EquipmentStateDTO;
import com.example.server.dtos.USEquipmentViewDTO;
import com.example.server.services.EavsService;
import com.example.server.services.FelonyPolicyService;
import com.example.server.services.VoterService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.CrossOrigin;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Controller contract tests. Uses standalone MockMvc rather than @WebMvcTest because
 * ServerApplication declares @EnableMongoRepositories, which makes a web slice drag in the
 * MongoDB repository infrastructure.
 */
@ExtendWith(MockitoExtension.class)
class ApiContractTest {

    @Mock
    private EavsService eavsService;

    @Mock
    private VoterService voterService;

    @Mock
    private FelonyPolicyService felonyPolicyService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(
                        new EavsController(eavsService),
                        new VoterController(voterService),
                        new FelonyPolicyController(felonyPolicyService))
                .setControllerAdvice(new ApiExceptionHandler())
                .build();
    }

    @Test
    void activeVoters_withNonNumericFips_returns400() throws Exception {
        mockMvc.perform(get("/api/eavs/activevoters/abc/2024"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("stateFips must be numeric"));
    }

    @Test
    void registeredVoters_withUnsupportedParty_returns400() throws Exception {
        when(voterService.getRegisteredVoters(eq("Adair"), eq("Whig"), anyInt(), anyInt()))
                .thenThrow(new IllegalArgumentException("party must be Dem or Rep"));

        mockMvc.perform(get("/api/voters/registered/Adair")
                        .param("party", "Whig")
                        .param("page", "0")
                        .param("size", "10"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("party must be Dem or Rep"));
    }

    @Test
    void registeredVoters_withOversizedPage_returns400() throws Exception {
        when(voterService.getRegisteredVoters(anyString(), any(), anyInt(), anyInt()))
                .thenThrow(new IllegalArgumentException("size must be between 1 and 200"));

        mockMvc.perform(get("/api/voters/registered/Adair")
                        .param("page", "0")
                        .param("size", "100000"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("size must be between 1 and 200"));
    }

    @Test
    void registeredVoters_withoutPagingParameters_returns400() throws Exception {
        mockMvc.perform(get("/api/voters/registered/Adair"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void voterBulkRoutes_areNotExposed() throws Exception {
        // Only the paged /registered route returns names. These three used to dump every voter in
        // a county or party, names included, in a single response.
        mockMvc.perform(get("/api/voters/Adair")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/voters/Adair/Dem")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/voters/party/Dem")).andExpect(status().isNotFound());
    }

    @Test
    void equipmentInfo_returnsTotalsWith200() throws Exception {
        when(eavsService.getEquipmentInfo(2024)).thenReturn(new USEquipmentViewDTO(
                2024,
                List.of(new EquipmentStateDTO("45", "SC", 2024, 1.0, 2.0, 3.0, 4.0))
        ));

        mockMvc.perform(get("/api/eavs/equipment/2024"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.states[0].state_fips").value("45"))
                .andExpect(jsonPath("$.states[0].scanner_total").value(4.0));
    }

    @Test
    void felonyPolicyController_doesNotOverrideTheGlobalCorsPolicy() {
        // A class-level @CrossOrigin("*") here used to override app.cors.allowed-origins.
        assertThat(FelonyPolicyController.class.getAnnotation(CrossOrigin.class)).isNull();
    }
}
