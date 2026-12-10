import { z } from "zod";
export const nativePointSchema = z.object({ id: z.string().uuid(), lat: z.number().finite().min(-90).max(90), lng: z.number().finite().min(-180).max(180), accuracy: z.number().finite().min(0).max(100000), captured_at: z.string().datetime({ offset: true }) }).strict();
const fix = { lat: z.number().finite().min(-90).max(90).optional(), lng: z.number().finite().min(-180).max(180).optional(), accuracy: z.number().finite().min(0).max(100000).optional(), captured_at: z.string().datetime({ offset: true }).optional(), error: z.string().max(80).optional() };
export const mobileLocationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("register"), installation_id: z.string().uuid(), name: z.string().trim().min(1).max(100), platform: z.enum(["android", "ios"]) }).strict(),
  z.object({ action: z.literal("health"), device_id: z.string().uuid(), permission: z.enum(["required", "foreground", "background", "denied"]), running: z.boolean(), pending_count: z.number().int().min(0).max(100000) }).strict(),
  z.object({ action: z.literal("config"), device_id: z.string().uuid() }).strict(),
  z.object({ action: z.literal("sync"), device_id: z.string().uuid(), session_id: z.string().uuid(), points: z.array(nativePointSchema).min(1).max(100) }).strict(),
  z.object({ action: z.literal("check_in"), device_id: z.string().uuid(), ...fix }).strict(),
  z.object({ action: z.literal("check_out"), device_id: z.string().uuid(), ...fix }).strict(),
]);