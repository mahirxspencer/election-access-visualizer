package com.example.server.controllers;

import com.example.server.dtos.*;
import com.example.server.services.EavsService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/eavs")
public class EavsController {

    private final EavsService eavsService;

    public EavsController(EavsService eavsService) {
        this.eavsService = eavsService;
    }

    @GetMapping("/cvapPct/{stateFips}")
    public CvapPctDTO getCvapPct(@PathVariable String stateFips) {
        String stateName = "invalid";
        // however you already map FIPS → state name
        if ("10".equals(stateFips)) stateName = "Delaware";
        if ("45".equals(stateFips)) stateName = "South Carolina";

        return eavsService.getCvapEligibilityPct(stateFips, stateName);
    }
    @GetMapping("/provisional/{stateFips}/{year}")
    public ProvisionalViewDTO getProvisionalForState(
            @PathVariable String stateFips,
            @PathVariable Integer year
    ) {
        return eavsService.getProvisionalViewForState(stateFips, year);
    }
    // GUI-8: Pollbook deletions
    @GetMapping("/pollbook-deletions/{stateFips}/{year}")
    public PollbookViewDTO getPollbookDeletions(
            @PathVariable String stateFips,
            @PathVariable Integer year
    ) {
        return eavsService.getPollbookDeletionViewForState(stateFips, year);
    }
    @GetMapping("/mailrejections/{stateFips}/{year}")
    public MailRejectionViewDTO getMailRejectionForState(
            @PathVariable String stateFips,
            @PathVariable Integer year
    ){
        return eavsService.getMailRejectionViewForState(stateFips, year);
    }
    //GUI Use Case 10
    @GetMapping("/equipment/{stateFips}/{year}")
    public List<VotingEquipmentDTO> getVotingEquipment(
            @PathVariable String stateFips,
            @PathVariable Integer year
    ) {
        return eavsService.getVotingEquipmentForState(stateFips, year);
    }
    @GetMapping("/activevoters/{stateFips}/{year}")
    public ActiveVotersViewDTO getActiveVotersForState(
            @PathVariable String stateFips,
            @PathVariable Integer year
    ){
        requireNumericFips(stateFips);
        return eavsService.getActiveVotersViewForState(stateFips, year);
    }

    @GetMapping("/equipment/{year}")
    public USEquipmentViewDTO getEquipmentInfo(
            @PathVariable Integer year
    ){
        return eavsService.getEquipmentInfo(year);
    }
    //GUI 15
    @GetMapping("/politicalcomparison/{stateFips}/{year}")
    public EAVSPoliticalComparisonDTO getPoliticalStateComparison(
            @PathVariable String stateFips,
            @PathVariable Integer year
    ){
        return eavsService.getPoliticalStateComparisonView(stateFips, year);
    }
    //GUI 21
    @GetMapping("/OptInOptOut/{year}")
    public List<OptInOptOutDTO> getOptInOptOutTableComparison(
            @PathVariable Integer year
    ){
        return eavsService.getOptInOptOutComparisons(year);
    }

    //GUI 22
    @GetMapping("/political-states-comparison/{year}")
    public List<PoliticalStateComparisonDTO> getPoliticalStateTableComparison(
            @PathVariable Integer year
    ){
        return eavsService.getPoliticalStateComparisons(year);
    }
    //GUI 23
    @GetMapping("/early-voting/{year}")
    public List<PoliticalEarlyVotingComparisonDTO> getPoliticalEarlyVotingComparison(
            @PathVariable int year
    ) {
        return eavsService.getPoliticalEarlyVotingComparisons(year);
    }

    @GetMapping("/equipment-quality-rejected/{stateFips}/{year}")
    public List<EquipmentQualityRejectedBallotsDTO> getGui25EquipmentQualityRejected(
            @PathVariable String stateFips,
            @PathVariable Integer year
    ) {
        return eavsService.getEquipmentQualityVsRejectedBallots(stateFips, year);
    }

    // The active-voters summary parses state_fips as an Integer; reject non-numeric input up front
    // instead of letting NumberFormatException surface as a 500.
    private static void requireNumericFips(String stateFips) {
        try {
            Integer.parseInt(stateFips.trim());
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("stateFips must be numeric");
        }
    }

}
