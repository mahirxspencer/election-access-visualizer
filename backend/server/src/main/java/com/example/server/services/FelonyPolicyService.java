package com.example.server.services;

import java.util.List;
import java.util.Optional;

import com.example.server.models.FelonyPolicy;
import com.example.server.repositories.FelonyPolicyRepository;
import org.springframework.stereotype.Service;

@Service
public class FelonyPolicyService {

    private final FelonyPolicyRepository felonyPolicyRepository;

    public FelonyPolicyService(FelonyPolicyRepository felonyPolicyRepository) {
        this.felonyPolicyRepository = felonyPolicyRepository;
    }

    public List<FelonyPolicy> getAllPolicies() {
        return felonyPolicyRepository.findAll();
    }

    public Optional<FelonyPolicy> getPolicyByStateName(String stateName) {
        return felonyPolicyRepository.findByStateName(stateName);
    }

    public List<FelonyPolicy> getPoliciesByCategory(String policyCategory) {
        return felonyPolicyRepository.findByPolicyCategory(policyCategory);
    }
}
