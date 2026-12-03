package com.example.server.services;
import com.example.server.dtos.*;
import com.example.server.models.Voter;
import com.example.server.repositories.VoterRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class VoterService {

    private final VoterRepository voterRepository;

    // Keeps a single page request from pulling an unbounded number of documents and names.
    private static final int MAX_PAGE_SIZE = 200;

    public VoterService(VoterRepository voterRepository) {
        this.voterRepository = voterRepository;
    }

    public List<Voter> getVotersByCounty(String county) {
        return voterRepository.findByCounty(county);
    }

    public List<Voter> getVotersByCountyAndParty(String county, String party) {
        return voterRepository.findByCountyAndParty(county, party);
    }

    public List<Voter> getVotersByParty(String party) {
        return voterRepository.findByParty(party);
    }

    public List<VoterRegCountyDTO> getVoterRegByCounty() {
        long stateTotal = voterRepository.count(); // statewide registered total

        List<VoterRegCountyAggDTO> aggRows = voterRepository.aggregateByCounty(); // single pipeline

        return aggRows.stream().map(r -> {
            long other = r.registered_total() - r.democratic() - r.republican() - r.unaffiliated();
            double pct = stateTotal == 0 ? 0.0 : (r.registered_total() * 100.0) / stateTotal;
            pct = Math.round(pct * 1000.0) / 1000.0; // 3 decimals

            return new VoterRegCountyDTO(
                    r.county(),
                    r.registered_total(),
                    r.democratic(),
                    r.republican(),
                    r.unaffiliated(),
                    other,
                    pct
            );
        }).toList();
    }

    public PagedVoterNamesDTO getRegisteredVoters(String county, String party, int page, int size) {

        if (page < 0) {
            throw new IllegalArgumentException("page must be zero or greater");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new IllegalArgumentException("size must be between 1 and " + MAX_PAGE_SIZE);
        }

        // enforce spec: party filter only allows Dem/Rep
        String normalizedParty = (party == null || party.isBlank()) ? null : party.trim();

        if (normalizedParty != null && !normalizedParty.equals("Dem") && !normalizedParty.equals("Rep")) {
            throw new IllegalArgumentException("party must be Dem or Rep");
        }

        Pageable pageable = PageRequest.of(page, size);

        Page<Voter> resultPage = (normalizedParty == null)
                ? voterRepository.findByCounty(county, pageable)
                : voterRepository.findByCountyAndParty(county, normalizedParty, pageable);

        List<VoterNameDTO> names = resultPage.getContent().stream()
                .map(v -> new VoterNameDTO(v.getName()))
                .toList();

        return new PagedVoterNamesDTO(
                county,
                normalizedParty,
                page,
                size,
                resultPage.getTotalElements(),
                resultPage.getTotalPages(),
                names
        );
    }

    public List<CensusBlockBubbleDTO> getCensusBlockBubbles() {
        // A few census blocks have no bubble geometry at all, and a bubble without
        // coordinates cannot be drawn, so they are dropped here rather than in the client.
        return voterRepository.getCensusBlockBubbles().stream()
                .filter(bubble -> bubble.lat() != null && bubble.lon() != null)
                .toList();
    }
}
