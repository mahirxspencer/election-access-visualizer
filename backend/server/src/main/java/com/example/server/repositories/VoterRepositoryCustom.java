package com.example.server.repositories;

import com.example.server.dtos.CensusBlockBubbleDTO;
import com.example.server.dtos.VoterRegCountyAggDTO;
import java.util.List;

public interface VoterRepositoryCustom {
    List<VoterRegCountyAggDTO> aggregateByCounty();
    List<CensusBlockBubbleDTO> getCensusBlockBubbles();
}

