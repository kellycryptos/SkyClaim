export const CITY_COORDS: Record<string, { lat: number; lon: number; label: string }> = {
  london: { lat: 51.5074, lon: -0.1278, label: "London, GB" },
  "new york": { lat: 40.7128, lon: -74.006, label: "New York, US" },
  "new york city": { lat: 40.7128, lon: -74.006, label: "New York, US" },
  nyc: { lat: 40.7128, lon: -74.006, label: "New York, US" },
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
  delhi: { lat: 28.6139, lon: 77.209, label: "New Delhi, IN" },
  lisbon: { lat: 38.7223, lon: -9.1393, label: "Lisbon, PT" },
  madrid: { lat: 40.4168, lon: -3.7038, label: "Madrid, ES" },
  rome: { lat: 41.9028, lon: 12.4964, label: "Rome, IT" },
  athens: { lat: 37.9838, lon: 23.7275, label: "Athens, GR" },
  dublin: { lat: 53.3498, lon: -6.2603, label: "Dublin, IE" },
  brussels: { lat: 50.8503, lon: 4.3517, label: "Brussels, BE" },
  vienna: { lat: 48.2082, lon: 16.3738, label: "Vienna, AT" },
  warsaw: { lat: 52.2297, lon: 21.0122, label: "Warsaw, PL" },
  oslo: { lat: 59.9139, lon: 10.7522, label: "Oslo, NO" },
  copenhagen: { lat: 55.6761, lon: 12.5683, label: "Copenhagen, DK" },
  atlanta: { lat: 33.749, lon: -84.388, label: "Atlanta, US" },
  dallas: { lat: 32.7767, lon: -96.797, label: "Dallas, US" },
  phoenix: { lat: 33.4484, lon: -112.074, label: "Phoenix, US" },
  cairo: { lat: 30.0444, lon: 31.2357, label: "Cairo, EG" },
  lagos: { lat: 6.5244, lon: 3.3792, label: "Lagos, NG" },
  "mexico city": { lat: 19.4326, lon: -99.1332, label: "Mexico City, MX" },
  "sao paulo": { lat: -23.5505, lon: -46.6333, label: "Sao Paulo, BR" },
  "buenos aires": { lat: -34.6037, lon: -58.3816, label: "Buenos Aires, AR" },
  bangkok: { lat: 13.7563, lon: 100.5018, label: "Bangkok, TH" },
  jakarta: { lat: -6.2088, lon: 106.8456, label: "Jakarta, ID" },
};

const US_STATE_NAMES: Record<string, string> = {
  al: "alabama", ak: "alaska", az: "arizona", ar: "arkansas", ca: "california", co: "colorado",
  ct: "connecticut", de: "delaware", fl: "florida", ga: "georgia", hi: "hawaii", id: "idaho",
  il: "illinois", "in": "indiana", ia: "iowa", ks: "kansas", ky: "kentucky", la: "louisiana",
  me: "maine", md: "maryland", ma: "massachusetts", mi: "michigan", mn: "minnesota", ms: "mississippi",
  mo: "missouri", mt: "montana", ne: "nebraska", nv: "nevada", nh: "new hampshire", nj: "new jersey",
  nm: "new mexico", ny: "new york", nc: "north carolina", nd: "north dakota", oh: "ohio", ok: "oklahoma",
  or: "oregon", pa: "pennsylvania", ri: "rhode island", sc: "south carolina", sd: "south dakota",
  tn: "tennessee", tx: "texas", ut: "utah", vt: "vermont", va: "virginia", wa: "washington",
  wv: "west virginia", wi: "wisconsin", wy: "wyoming", dc: "district of columbia",
};

async function openMeteoGeocode(name: string, qualifier?: string): Promise<{ lat: number; lon: number; label: string } | null> {
  try {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=8&language=en&format=json`,
      { headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" }, signal: AbortSignal.timeout(4500) }
    );
    if (geoRes.ok) {
      const g = await geoRes.json().catch(() => ({}));
      const results: any[] = Array.isArray(g?.results) ? g.results : [];
      if (results.length > 0) {
        const q = (qualifier || "").trim().toLowerCase();
        const expandedState = US_STATE_NAMES[q];
        const normCountry = q === "uk" ? "gb" : q === "usa" || q === "united states" ? "us" : q;
        const filtered = normCountry
          ? results.filter((r) => {
              const cc = String(r.country_code || "").toLowerCase();
              const cn = String(r.country || "").toLowerCase();
              const adm = String(r.admin1 || "").toLowerCase();
              return (
                cc === normCountry ||
                cn === normCountry ||
                cn.includes(normCountry) ||
                adm === normCountry ||
                adm.startsWith(normCountry) ||
                (expandedState ? adm === expandedState || cc === "us" && adm.includes(expandedState) : false)
              );
            })
          : [];
        const pool = filtered.length > 0 ? filtered : results;
        const hit = pool.sort((a, b) => Number(b.population || 0) - Number(a.population || 0))[0];
        if (hit && typeof hit.latitude === "number" && typeof hit.longitude === "number") {
          return {
            lat: hit.latitude,
            lon: hit.longitude,
            label: [hit.name, hit.admin1 && hit.country_code === "US" ? hit.admin1 : null, hit.country_code].filter(Boolean).join(", "),
          };
        }
      }
    }
  } catch {}
  return null;
}

export async function geocodeLocation(location: string): Promise<{ lat: number; lon: number; label: string } | null> {
  const coord = location.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (coord) {
    return { lat: Number(coord[1]), lon: Number(coord[2]), label: `${coord[1]},${coord[2]}` };
  }

  const trimmed = location.trim();
  const parts = trimmed.split(",").map((s) => s.trim()).filter(Boolean);
  const primaryName = parts[0] || trimmed;
  const qualifier = parts.length > 1 ? parts.slice(1).join(" ") : undefined;
  const key = primaryName.toLowerCase();

  if (CITY_COORDS[key]) {
    if (!qualifier) return CITY_COORDS[key];
    const cityCountry = CITY_COORDS[key].label.split(",")[1]?.trim().toLowerCase() || "";
    const qLower = qualifier.toLowerCase();
    const mapped = qLower === "uk" ? "gb" : qLower === "usa" || qLower === "united states" ? "us" : qLower;
    if (!cityCountry || mapped === cityCountry || cityCountry.includes(mapped) || qLower.length === 2) {
      // Only trust hardcoded shortcut when country matches (or let Open-Meteo resolve disambiguated qualifiers)
      if (mapped === cityCountry || mapped === "united kingdom" && cityCountry === "gb" || mapped === "france" && cityCountry === "fr" || mapped === "japan" && cityCountry === "jp" || mapped === "sweden" && cityCountry === "se" || mapped === "australia" && cityCountry === "au" || mapped === "canada" && cityCountry === "ca" || mapped === "uae" && cityCountry === "ae") {
        return CITY_COORDS[key];
      }
    }
  }

  const hit = (await openMeteoGeocode(primaryName, qualifier)) || (parts.length > 1 ? await openMeteoGeocode(trimmed) : null);
  if (hit) return hit;

  if (CITY_COORDS[key]) return CITY_COORDS[key];

  // Try extracting city from natural-language question (e.g. "What is the AQI in Paris, France right now?")
  const inMatch = trimmed.match(/\b(?:in|at|for|near)\s+([A-Z][a-zA-Z\s,-]{2,40}?)(?:\s+(?:today|now|currently|right now|yesterday|on\s+\d)|\?|$)/i);
  if (inMatch) {
    const extracted = inMatch[1].trim().replace(/[,.]+$/, "");
    const eParts = extracted.split(",").map((s) => s.trim()).filter(Boolean);
    const eCity = eParts[0] || extracted;
    const eQual = eParts.length > 1 ? eParts.slice(1).join(" ") : undefined;
    const exHit =
      (!eQual && CITY_COORDS[eCity.toLowerCase()]) ||
      (await openMeteoGeocode(eCity, eQual)) ||
      CITY_COORDS[eCity.toLowerCase()];
    if (exHit) return exHit;
  }

  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(trimmed)}&format=json&limit=1`,
      { headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0 (contact@skyclaim.dev)" }, signal: AbortSignal.timeout(4500) }
    );
    if (nomRes.ok) {
      const arr = await nomRes.json().catch(() => []);
      if (Array.isArray(arr) && arr[0]?.lat && arr[0]?.lon) {
        return {
          lat: Number(arr[0].lat),
          lon: Number(arr[0].lon),
          label: String(arr[0].display_name || trimmed).split(",").slice(0, 2).join(","),
        };
      }
    }
  } catch {}

  return null;
}
