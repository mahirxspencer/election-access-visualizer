package com.example.server.repositories;

import com.example.server.dtos.CensusBlockBubbleDTO;
import com.example.server.dtos.VoterRegCountyAggDTO;
import com.example.server.models.Voter;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.aggregation.ConditionalOperators;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class VoterRepositoryCustomImpl implements VoterRepositoryCustom {

    private final MongoTemplate mongoTemplate;

    public VoterRepositoryCustomImpl(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    @Override
    public List<VoterRegCountyAggDTO> aggregateByCounty() {
        Aggregation agg = Aggregation.newAggregation(
                Aggregation.group("County_Desc")
                        .count().as("registered_total")
                        .sum(ConditionalOperators.when(Criteria.where("PolitalAff").is("Dem")).then(1).otherwise(0)).as("democratic")
                        .sum(ConditionalOperators.when(Criteria.where("PolitalAff").is("Rep")).then(1).otherwise(0)).as("republican")
                        .sum(ConditionalOperators.when(Criteria.where("PolitalAff").is("Ind")).then(1).otherwise(0)).as("unaffiliated"),

                Aggregation.project("registered_total", "democratic", "republican", "unaffiliated")
                        .and("_id").as("county"),

                Aggregation.sort(Sort.Direction.ASC, "county")
        );
        // Derive the collection name from the model so it cannot drift from @Document.
        return mongoTemplate.aggregate(agg, mongoTemplate.getCollectionName(Voter.class), VoterRegCountyAggDTO.class)
                .getMappedResults();
    }

    @Override
    public List<CensusBlockBubbleDTO> getCensusBlockBubbles() {
        Aggregation agg = Aggregation.newAggregation(
                Aggregation.match(Criteria.where("blockBubble").ne(null)),
                Aggregation.group("Census_Block")
                        .first("blockBubble.lon").as("lon")
                        .first("blockBubble.lat").as("lat")
                        .first("blockBubble.majorityParty").as("majorityParty"),
                Aggregation.project("lon","lat","majorityParty")
                        .and("_id").as("censusBlock")
        );

        return mongoTemplate.aggregate(agg, mongoTemplate.getCollectionName(Voter.class), CensusBlockBubbleDTO.class)
                .getMappedResults();
    }
}
