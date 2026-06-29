package com.example.server.repositories;

import com.example.server.models.PoliticalPartyVotes;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface PoliticalPartyRepository extends MongoRepository<PoliticalPartyVotes, String> {

    PoliticalPartyVotes findByState(String state);

}
