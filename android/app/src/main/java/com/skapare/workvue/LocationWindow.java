package com.skapare.workvue;
import java.time.Instant;
final class LocationWindow {
    static long remaining(String stopAt, String serverTime, long requestElapsed) {
        return Math.max(0, Instant.parse(stopAt).toEpochMilli() - Instant.parse(serverTime).toEpochMilli() - Math.max(0, requestElapsed));
    }
}
