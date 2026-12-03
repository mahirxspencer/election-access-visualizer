package com.example.server.services;
import com.example.server.dtos.*;
import com.example.server.models.Voter;
import com.example.server.repositories.VoterRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class VoterService {

    private final VoterRepository voterRepository;

    // Keeps a single page request from pulling an unbounded number of documents and names.
    private static final int MAX_PAGE_SIZE = 200;

    // The voter collection is a static extract: nothing in this API writes to it, so the two
    // derived views below are computed once per process instead of on every request. Both cost
    // a 2.08M-document scan (about 2.3 s each); a restart picks up a newly loaded extract.
    private final Object countyRegistrationLock = new Object();
    private volatile List<VoterRegCountyDTO> countyRegistration;

    private final Object censusBlockBubbleLock = new Object();
    private volatile List<CensusBlockBubbleDTO> censusBlockBubbles;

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
        List<VoterRegCountyDTO> cached = countyRegistration;
        if (cached != null) {
            return cached;
        }

        synchronized (countyRegistrationLock) {
            if (countyRegistration == null) {
                countyRegistration = computeVoterRegByCounty();
            }
            return countyRegistration;
        }
    }

    private List<VoterRegCountyDTO> computeVoterRegByCounty() {
        List<VoterRegCountyAggDTO> aggRows = voterRepository.aggregateByCounty(); // single pipeline

        // The statewide total is the sum of the county rows. Asking the database for it again
        // meant a separate count() over all 2.08M voters, which cost about 2 s on its own.
        long stateTotal = aggRows.stream().mapToLong(VoterRegCountyAggDTO::registered_total).sum();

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
        List<CensusBlockBubbleDTO> cached = censusBlockBubbles;
        if (cached != null) {
            return cached;
        }

        synchronized (censusBlockBubbleLock) {
            if (censusBlockBubbles == null) {
                // A few census blocks have no bubble geometry at all, and a bubble without
                // coordinates cannot be drawn, so they are dropped here rather than in the client.
                censusBlockBubbles = voterRepository.getCensusBlockBubbles().stream()
                        .filter(bubble -> bubble.lat() != null && bubble.lon() != null)
                        .toList();
            }
            return censusBlockBubbles;
        }
    }

    /**
     * The census-block bubbles as parallel arrays instead of one object per block. The object
     * form serialised to 10.9 MB for 105,676 blocks; this carries the same points in about 2 MB,
     * and coordinates are rounded to five decimals (about one metre), which is finer than a
     * two-pixel dot can show.
     */
    public CensusBlockBubbleSeriesDTO getCensusBlockBubbleSeries() {
        List<CensusBlockBubbleDTO> bubbles = getCensusBlockBubbles();

        List<Double> lat = new ArrayList<>(bubbles.size());
        List<Double> lon = new ArrayList<>(bubbles.size());
        StringBuilder parties = new StringBuilder(bubbles.size());

        for (CensusBlockBubbleDTO bubble : bubbles) {
            lat.add(roundCoordinate(bubble.lat()));
            lon.add(roundCoordinate(bubble.lon()));
            parties.append(partyCode(bubble.majorityParty()));
        }

        return new CensusBlockBubbleSeriesDTO(parties.toString(), lat, lon);
    }

    private static double roundCoordinate(double value) {
        return Math.round(value * 100_000.0) / 100_000.0;
    }

    // "U" covers everything that is neither R nor D, which the overlay draws in grey.
    private static char partyCode(String majorityParty) {
        if ("R".equals(majorityParty)) {
            return 'R';
        }
        if ("D".equals(majorityParty)) {
            return 'D';
        }
        return 'U';
    }
}
