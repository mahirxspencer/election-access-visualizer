package com.example.server.services;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Fills both derived voter caches as soon as the context is ready. Without this the first visitor
 * pays for the two 2.08M-document scans, which take roughly 15 s together on the development machine
 * (5 s for the counties, 7.7 s for the bubbles, more when the machine is busy).
 *
 * <p>The work runs on a daemon thread so start-up is not delayed and {@code /api/health} answers
 * immediately. A request for a view that is already being filled waits on that view's lock instead
 * of scanning a second time; a request for the other view scans alongside the warm-up, competing
 * with it. A warm-up that cannot reach MongoDB only logs a warning, exactly as a failing first
 * request would.
 *
 * <p>Disable with {@code eavs.cache-warmup.enabled=false}; the test profile does, so the context
 * test does not scan the development dataset.
 */
@Component
@ConditionalOnProperty(name = "eavs.cache-warmup.enabled", havingValue = "true", matchIfMissing = true)
public class VoterCacheWarmup {

    private static final Logger log = LoggerFactory.getLogger(VoterCacheWarmup.class);

    private final VoterService voterService;

    public VoterCacheWarmup(VoterService voterService) {
        this.voterService = voterService;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void warmOnStartup() {
        Thread thread = new Thread(this::warm, "voter-cache-warmup");
        thread.setDaemon(true);
        thread.start();
    }

    // Package-private so the test can run it on the calling thread instead of racing it.
    void warm() {
        long start = System.nanoTime();

        try {
            int counties = voterService.getVoterRegByCounty().size();
            log.info("Warmed county registration cache: {} counties", counties);
        } catch (RuntimeException e) {
            log.warn("Could not warm the county registration cache; the first request will retry", e);
        }

        try {
            int blocks = voterService.getCensusBlockBubbleSeries().parties().length();
            log.info("Warmed census-block bubble cache: {} blocks", blocks);
        } catch (RuntimeException e) {
            log.warn("Could not warm the census-block bubble cache; the first request will retry", e);
        }

        log.info("Voter cache warm-up finished in {} ms", (System.nanoTime() - start) / 1_000_000);
    }
}
