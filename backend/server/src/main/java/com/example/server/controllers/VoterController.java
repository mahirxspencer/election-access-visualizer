package com.example.server.controllers;

import com.example.server.dtos.CensusBlockBubbleSeriesDTO;
import com.example.server.dtos.PagedVoterNamesDTO;
import com.example.server.dtos.VoterRegCountyDTO;
import com.example.server.services.VoterService;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/voters")                                      //Routes map by /api/voters/route/parameter
public class VoterController {

    private final VoterService voterService;
    public VoterController(VoterService voterService){
        this.voterService = voterService;
    }

    // GUI-17: table + choropleth values per county
    @GetMapping("/registration/by-county")
    public List<VoterRegCountyDTO> getRegistrationByCounty() {
        return voterService.getVoterRegByCounty();
    }

    //GUI 18
    @GetMapping("/bubbles/census-block")
    public CensusBlockBubbleSeriesDTO getCensusBlockBubbles() {
        return voterService.getCensusBlockBubbleSeries();
    }

    //GUI-19
    @GetMapping("/registered/{county}")
    public PagedVoterNamesDTO getRegisteredVoters(
            @PathVariable String county,
            @RequestParam(required = false) String party, // "Dem" or "Rep"
            @RequestParam int page,
            @RequestParam int size
    ) {
        return voterService.getRegisteredVoters(county, party, page, size);
    }

}
