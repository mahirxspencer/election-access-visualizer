package com.example.server.repositories;

import com.example.server.models.Voter;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

@Repository
public interface VoterRepository extends MongoRepository<Voter, String>, VoterRepositoryCustom {
    Page<Voter> findByCounty(String county, Pageable pageable);
    Page<Voter> findByCountyAndParty(String county, String party, Pageable pageable);
}
