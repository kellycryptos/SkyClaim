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
  peking: { lat: 39.9042, lon: 116.4074, label: "Beijing, CN" },
  seoul: { lat: 37.5665, lon: 126.978, label: "Seoul, KR" },
  "new delhi": { lat: 28.6139, lon: 77.209, label: "New Delhi, IN" },
  delhi: { lat: 28.6139, lon: 77.209, label: "New Delhi, IN" },
  bangalore: { lat: 12.9716, lon: 77.5946, label: "Bengaluru, IN" },
  bengaluru: { lat: 12.9716, lon: 77.5946, label: "Bengaluru, IN" },
  bombay: { lat: 19.076, lon: 72.8777, label: "Mumbai, IN" },
  kolkata: { lat: 22.5726, lon: 88.3639, label: "Kolkata, IN" },
  calcutta: { lat: 22.5726, lon: 88.3639, label: "Kolkata, IN" },
  chennai: { lat: 13.0827, lon: 80.2707, label: "Chennai, IN" },
  madras: { lat: 13.0827, lon: 80.2707, label: "Chennai, IN" },
  washington: { lat: 38.9072, lon: -77.0369, label: "Washington, US" },
  "washington dc": { lat: 38.9072, lon: -77.0369, label: "Washington, US" },
  "washington d.c.": { lat: 38.9072, lon: -77.0369, label: "Washington, US" },
  sf: { lat: 37.7749, lon: -122.4194, label: "San Francisco, US" },
  la: { lat: 34.0522, lon: -118.2437, label: "Los Angeles, US" },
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

const COUNTRY_ALIASES: Record<string, string> = {
  uk: "gb", "united kingdom": "gb", england: "gb", scotland: "gb", wales: "gb", "great britain": "gb",
  usa: "us", "united states": "us", "united states of america": "us",
  uae: "ae", "united arab emirates": "ae",
  india: "in", china: "cn", japan: "jp", france: "fr", germany: "de", sweden: "se",
  australia: "au", canada: "ca", brazil: "br", brasil: "br", mexico: "mx",
  spain: "es", italy: "it", portugal: "pt", ireland: "ie", belgium: "be",
  austria: "at", poland: "pl", norway: "no", denmark: "dk", netherlands: "nl",
  holland: "nl", switzerland: "ch", singapore: "sg", indonesia: "id", thailand: "th",
  egypt: "eg", nigeria: "ng", pakistan: "pk", argentina: "ar", "south korea": "kr",
  korea: "kr", greece: "gr",
};

const KNOWN_TRAILING_QUALIFIERS = new Set<string>([
  ...Object.keys(US_STATE_NAMES),
  ...Object.keys(COUNTRY_ALIASES).filter((k) => k.length <= 3),
  "us", "gb", "uk", "in", "cn", "jp", "fr", "de", "se", "au", "br", "mx", "es", "it",
  "pt", "ie", "be", "at", "pl", "no", "dk", "nl", "ch", "sg", "id", "th", "eg", "ng", "pk", "ar", "kr", "gr",
]);

function normalizeQualifier(q?: string): string {
  const low = (q || "").trim().toLowerCase().replace(/\.+$/g, "");
  return COUNTRY_ALIASES[low] || low;
}

function cityEntryMatchesQualifier(entry: { lat: number; lon: number; label: string }, qualifier?: string): boolean {
  if (!qualifier) return true;
  const cityCountry = entry.label.split(",")[1]?.trim().toLowerCase() || "";
  const norm = normalizeQualifier(qualifier);
  if (!cityCountry) return true;
  if (norm === cityCountry) return true;
  // US state abbreviation or full name matches "US" city labels only when state belongs to that city
  if (cityCountry === "us") {
    const cityName = entry.label.split(",")[0].trim().toLowerCase();
    const stateFull = US_STATE_NAMES[norm] || norm;
    const cityToState: Record<string, string> = {
      "new york": "new york", chicago: "illinois", "san francisco": "california",
      "los angeles": "california", miami: "florida", houston: "texas",
      denver: "colorado", seattle: "washington", boston: "massachusetts",
      atlanta: "georgia", dallas: "texas", phoenix: "arizona",
      washington: "district of columbia",
    };
    return cityToState[cityName] === stateFull;
  }
  return false;
}

function stripDomainSuffix(raw: string): string {
  return raw
    .trim()
    .replace(/[?,.;!]+$/g, "")
    .replace(/\s+(?:right\s+now|currently|today|tonight|tomorrow|yesterday|at\s+the\s+moment|this\s+(?:morning|afternoon|evening|week|hour)|air\s+quality(?:\s+index)?|aqi|pm2\.?5|pm10|ozone|pollution|weather(?:\s+forecast)?|forecast|temperature|storm(?:\s+alerts?)?|alerts?|conditions?|levels?)\s*$/i, "")
    .trim()
    .replace(/[?,.;!]+$/g, "");
}

function splitCityAndQualifier(raw: string): { primaryName: string; qualifier?: string } {
  let trimmed = raw.trim().replace(/[?,.;!]+$/, "");
  // Strip repeated trailing filler words like "Beijing, China air quality right now?"
  for (let k = 0; k < 3; k++) {
    const next = stripDomainSuffix(trimmed);
    if (next === trimmed) break;
    trimmed = next;
  }
  const parts = trimmed.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length > 1) {
    return { primaryName: parts[0], qualifier: parts.slice(1).join(" ") };
  }
  // Handle space-separated state/country suffix like "San Francisco CA" or "London UK"
  const m = trimmed.match(/^(.+?)\s+([A-Za-z]{2,3}|D\.C\.)$/i);
  if (m) {
    const candidateQual = m[2].toLowerCase().replace(/\./g, "");
    if (KNOWN_TRAILING_QUALIFIERS.has(candidateQual)) {
      return { primaryName: m[1].trim(), qualifier: candidateQual };
    }
  }
  return { primaryName: trimmed, qualifier: undefined };
}

async function openMeteoGeocode(name: string, qualifier?: string): Promise<{ lat: number; lon: number; label: string } | null> {
  try {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10&language=en&format=json`,
      { headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" }, signal: AbortSignal.timeout(4500) }
    );
    if (geoRes.ok) {
      const g = await geoRes.json().catch(() => ({}));
      const results: any[] = Array.isArray(g?.results) ? g.results : [];
      if (results.length > 0) {
        const q = (qualifier || "").trim().toLowerCase().replace(/\.+$/g, "");
        const expandedState = US_STATE_NAMES[q];
        const normCountry = normalizeQualifier(q);
        const filtered = normCountry
          ? results.filter((r) => {
              const cc = String(r.country_code || "").toLowerCase();
              const cn = String(r.country || "").toLowerCase();
              const adm = String(r.admin1 || "").toLowerCase();
              if (expandedState) {
                return cc === "us" && (adm === expandedState || adm.includes(expandedState));
              }
              return (
                cc === normCountry ||
                cn === normCountry ||
                cn === q ||
                cn.includes(q) ||
                adm === q ||
                adm.startsWith(q)
              );
            })
          : results;
        // Do NOT silently fall back to a wrong country when the caller gave an explicit qualifier.
        if (normCountry && filtered.length === 0) return null;
        const hit = filtered.sort((a, b) => Number(b.population || 0) - Number(a.population || 0))[0];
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
  const { primaryName, qualifier } = splitCityAndQualifier(trimmed);
  const key = primaryName.toLowerCase();

  if (CITY_COORDS[key] && cityEntryMatchesQualifier(CITY_COORDS[key], qualifier)) {
    return CITY_COORDS[key];
  }

  // Only try direct geocoding on short location-like strings (not full natural-language questions).
  const isQuestionLike = trimmed.includes("?") || trimmed.split(/\s+/).length > 5;
  if (!isQuestionLike) {
    const hit =
      (await openMeteoGeocode(primaryName, qualifier)) ||
      (trimmed.includes(",") ? await openMeteoGeocode(trimmed) : null);
    if (hit) return hit;
  }

  // Extract city from natural-language questions by splitting on prepositions and scanning right-to-left
  // so "Is the air quality good for running in Seattle right now?" tries "Seattle" before "running".
  const segments = trimmed.split(/\b(?:in|at|near|for)\s+/i);
  if (segments.length > 1) {
    for (let i = segments.length - 1; i >= 1; i--) {
      const { primaryName: eCity, qualifier: eQual } = splitCityAndQualifier(segments[i]);
      if (!eCity || eCity.length < 2) continue;
      const eKey = eCity.toLowerCase();
      if (CITY_COORDS[eKey] && cityEntryMatchesQualifier(CITY_COORDS[eKey], eQual)) {
        return CITY_COORDS[eKey];
      }
      if (eCity.split(/\s+/).length <= 4) {
        const exHit = await openMeteoGeocode(eCity, eQual);
        if (exHit) return exHit;
        if (eQual) {
          const nomCandidate = await nominatimGeocode(`${eCity}, ${eQual}`);
          if (nomCandidate) return nomCandidate;
        }
      }
    }
  }

  if (CITY_COORDS[key] && !qualifier) return CITY_COORDS[key];

  return nominatimGeocode(trimmed);
}

async function nominatimGeocode(query: string): Promise<{ lat: number; lon: number; label: string } | null> {
  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`,
      { headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0 (contact@skyclaim.dev)" }, signal: AbortSignal.timeout(4500) }
    );
    if (nomRes.ok) {
      const arr = await nomRes.json().catch(() => []);
      if (Array.isArray(arr) && arr[0]?.lat && arr[0]?.lon) {
        return {
          lat: Number(arr[0].lat),
          lon: Number(arr[0].lon),
          label: String(arr[0].display_name || query).split(",").slice(0, 2).join(","),
        };
      }
    }
  } catch {}
  return null;
}
