package com.example.server.services;

import com.example.server.models.PoliticalPartyVotes;
import com.example.server.repositories.PoliticalPartyRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class PoliticalPartyVotesService {

    private final PoliticalPartyRepository repository;

    public PoliticalPartyVotesService(PoliticalPartyRepository repository) {
        this.repository = repository;
    }

    public PoliticalPartyVotes getStateInfo(String state) {
        return repository.findByState(state);
    }

    public List<PoliticalPartyVotes> getAllPoliticalInfo() {
        return repository.findAll();
    }
}
