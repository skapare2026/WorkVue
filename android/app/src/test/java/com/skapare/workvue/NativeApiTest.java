package com.skapare.workvue;
import org.junit.Test;
import static org.junit.Assert.*;
public class NativeApiTest {
    @Test public void acceptsApprovedWorkspaceEndpoint() {
        assertTrue(NativeApi.trustedEndpoint("https://hr.skapare.app/api/public/mobile/v1/location"));
        assertTrue(NativeApi.trustedEndpoint("https://skapare.app/api/public/mobile/v1/location"));
    }
    @Test public void rejectsCleartextUnknownHostsPortsAndWrongPaths() {
        assertFalse(NativeApi.trustedEndpoint("http://hr.skapare.app/api/public/mobile/v1/location"));
        assertFalse(NativeApi.trustedEndpoint("https://unknown.skapare.app/api/public/mobile/v1/location"));
        assertFalse(NativeApi.trustedEndpoint("https://hr.skapare.app.evil.example/api/public/mobile/v1/location"));
        assertFalse(NativeApi.trustedEndpoint("https://hr.skapare.app:8443/api/public/mobile/v1/location"));
        assertFalse(NativeApi.trustedEndpoint("https://hr.skapare.app/api/public/other"));
    }
}
