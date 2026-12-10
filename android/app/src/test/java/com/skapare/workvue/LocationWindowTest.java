package com.skapare.workvue;
import org.junit.Test;
import static org.junit.Assert.*;
public class LocationWindowTest {
    @Test public void subtractsAuthorizationRoundTripBeforeCollection() {
        assertEquals(57000L, LocationWindow.remaining("2026-12-09T12:01:00Z", "2026-12-09T12:00:00Z", 3000L));
    }
    @Test public void neverAllowsCollectionAfterWorkingHours() {
        assertEquals(0L, LocationWindow.remaining("2026-12-09T12:00:00Z", "2026-12-09T12:01:00Z", 0L));
        assertEquals(0L, LocationWindow.remaining("2026-12-09T12:01:00Z", "2026-12-09T12:00:00Z", 61000L));
    }
}
