package com.example.server.controllers;

import com.example.server.models.PoliticalPartyVotes;
import com.example.server.services.PoliticalPartyVotesService;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController

@RequestMapping("/api/stateVotes")
public class StateVotesController {
    private final PoliticalPartyVotesService politicalPartyVotesService;

    public StateVotesController(PoliticalPartyVotesService politicalPartyVotesService) {
        this.politicalPartyVotesService = politicalPartyVotesService;
    }

    @GetMapping("/{state}")
    public PoliticalPartyVotes getStateInfo(@PathVariable String state) {
        return politicalPartyVotesService.getStateInfo(state);
    }

    @GetMapping("/all")
    public List<PoliticalPartyVotes> getAllPoliticalInfo(){
        return politicalPartyVotesService.getAllPoliticalInfo();
    }
}
