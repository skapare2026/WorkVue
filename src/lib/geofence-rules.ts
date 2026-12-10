export const MIN_FENCE_RADIUS = 50;
export const MAX_FENCE_RADIUS = 1000;
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const LOCATION_CATEGORIES = [["office", "Office"], ["field_executive", "Field"], ["wfh", "Work from home"], ["manager", "Manager"]] as const;

export function validateOffice(input: { name: string; lat: string; lng: string; radius: string }): string | null {
  if (input.name.trim().length < 2 || input.name.trim().length > 150) return "Enter an office name between 2 and 150 characters.";
  if (!input.lat.trim() || !input.lng.trim() || !Number.isFinite(Number(input.lat)) || !Number.isFinite(Number(input.lng)) || Math.abs(Number(input.lat)) > 90 || Math.abs(Number(input.lng)) > 180) return "Enter valid latitude and longitude.";
  const radius = Number(input.radius);
  if (!Number.isInteger(radius) || radius < MIN_FENCE_RADIUS || radius > MAX_FENCE_RADIUS) return "Radius must be 50 to 1,000 metres.";
  return null;
}

export function shouldCaptureLocation(settings: { enabled: boolean; geofence_enforced: boolean } | null | undefined, self: boolean, privacy: boolean): boolean {
  return self && privacy && !!settings && (settings.enabled || settings.geofence_enforced);
}

export function spreadsheetCell(value: unknown): string | number | boolean {
  if (typeof value === "number" || typeof value === "boolean") return value;
  const text = String(value ?? "");
  return /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
}