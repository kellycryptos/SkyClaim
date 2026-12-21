export const CITY_COORDS: Record<string, { lat: number; lon: number; label: string }> = {
  london: { lat: 51.5074, lon: -0.1278, label: "London, GB" },
  "new york": { lat: 40.7128, lon: -74.006, label: "New York, US" },
  tokyo: { lat: 35.6762, lon: 139.6503, label: "Tokyo, JP" },
  paris: { lat: 48.8566, lon: 2.3522, label: "Paris, FR" },
  chicago: { lat: 41.8781, lon: -87.6298, label: "Chicago, US" },
  berlin: { lat: 52.52, lon: 13.405, label: "Berlin, DE" },
  lahore: { lat: 31.5204, lon: 74.3587, label: "Lahore, PK" },
  karachi: { lat: 24.8607, lon: 67.0011, label: "Karachi, PK" },
  singapore: { lat: 1.3521, lon: 103.8198, label: "Singapore, SG" },
  dubai: { lat: 25.2048, lon: 55.2708, label: "Dubai, AE" },
  san_francisco: { lat: 37.7749, lon: -122.4194, label: "San Francisco, US" },
  "san francisco": { lat: 37.7749, lon: -122.4194, label: "San Francisco, US" },
  los_angeles: { lat: 34.0522, lon: -118.2437, label: "Los Angeles, US" },
  "los angeles": { lat: 34.0522, lon: -118.2437, label: "Los Angeles, US" },
  stockholm: { lat: 59.3293, lon: 18.0686, label: "Stockholm, SE" },
  toronto: { lat: 43.6532, lon: -79.3832, label: "Toronto, CA" },
  sydney: { lat: -33.8688, lon: 151.2093, label: "Sydney, AU" },
  mumbai: { lat: 19.076, lon: 72.8777, label: "Mumbai, IN" },
  frankfurt: { lat: 50.1109, lon: 8.6821, label: "Frankfurt, DE" },
  amsterdam: { lat: 52.3676, lon: 4.9041, label: "Amsterdam, NL" },
  miami: { lat: 25.7617, lon: -80.1918, label: "Miami, US" },
  houston: { lat: 29.7604, lon: -95.3698, label: "Houston, US" },
  denver: { lat: 39.7392, lon: -104.9903, label: "Denver, US" },
  seattle: { lat: 47.6062, lon: -122.3321, label: "Seattle, US" },
  boston: { lat: 42.3601, lon: -71.0589, label: "Boston, US" },
  zurich: { lat: 47.3769, lon: 8.5417, label: "Zurich, CH" },
  beijing: { lat: 39.9042, lon: 116.4074, label: "Beijing, CN" },
  seoul: { lat: 37.5665, lon: 126.978, label: "Seoul, KR" },
  "new delhi": { lat: 28.6139, lon: 77.209, label: "New Delhi, IN" },
};

export async function geocodeLocation(location: string): Promise<{ lat: number; lon: number; label: string } | null> {
  const coord = location.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (coord) {
    return { lat: Number(coord[1]), lon: Number(coord[2]), label: location };
  }

  try {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=en&format=json`,
      { headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" }, signal: AbortSignal.timeout(4500) }
    );
    if (geoRes.ok) {
      const g = await geoRes.json().catch(() => ({}));
      const hit = g?.results?.[0];
      if (hit && typeof hit.latitude === "number" && typeof hit.longitude === "number") {
        return {
          lat: hit.latitude,
          lon: hit.longitude,
          label: [hit.name, hit.country_code].filter(Boolean).join(", "),
        };
      }
    }
  } catch {}

  const key = location.trim().toLowerCase().split(",")[0].trim();
  if (CITY_COORDS[key]) return CITY_COORDS[key];

  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location)}&format=json&limit=1`,
      { headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0 (contact@skyclaim.dev)" }, signal: AbortSignal.timeout(4500) }
    );
    if (nomRes.ok) {
      const arr = await nomRes.json().catch(() => []);
      if (Array.isArray(arr) && arr[0]?.lat && arr[0]?.lon) {
        return {
          lat: Number(arr[0].lat),
          lon: Number(arr[0].lon),
          label: String(arr[0].display_name || location).split(",").slice(0, 2).join(","),
        };
      }
    }
  } catch {}

  return null;
}
