# Track 1 · Miners Brief (Top 3 + Runner-Up)

**Owner Wallet:** `0x5392fa51f3A62A10Eba58f11a477d457fc81575c` · **Host:** `https://skyclaimpro.vercel.app` · **Target Floor:** `≥ 70/100` overall, `≥ 24/35` intelligence quality  
**Fleet State (29 Dec live devnode):** `16` registered (`#6764`–`#6779`), **`16/16` active & HTTP 200 verified live** (`routable=true`). Across `28` intents: **`23` approved**, **`1` rejected** (`#6764` `AIR_QUALITY_INDEX_GENERAL`, `1/4` from `2026-12-26` — geocoding fix verified live on Vercel for London/Tokyo/Delhi/São Paulo/Lagos/LA, awaiting regrade), **`4` inconclusive** (`#6770` `SPORTS_SCORE_GENERAL`, `#6771` `ONCHAIN_TX_LOOKUP_GENERAL`, `#6775` `ONCHAIN_METRIC_VERIFY_GENERAL`, `#6776` `RESEARCH_SYNTHESIS_GENERAL`). Below are the strongest entries for independent testing.

---

## 1. What Each Miner Does

| Reg ID | Slug | Intents | Endpoint(s) | Live Upstream Sources | YAML Spec |
|---:| :--- | :--- | :--- | :--- | :--- |
| **`6768`** | `skyclaim-defillama-crypto-v1` | `CRYPTO_PRICE_USD` | `GET /api/miner/crypto-price?asset=...` | DefiLlama Coins API (+ CoinGecko fallback) | [`yaml`](../../public/miners/skyclaim-defillama-crypto-v1.yaml) |
| **`6767`** | `skyclaim-cve-nvd-osv-v1` | `CVE_LOOKUP_CVSS`, `VULNERABILITY_TRIAGE_GENERAL` | `GET /api/miner/cve?cve_id=...` | NIST NVD 2.0 (+ GitHub Advisory / OSV fallback) | [`yaml`](../../public/miners/skyclaim-cve-nvd-osv-v1.yaml) |
| **`6772`** | `skyclaim-faa-metar-v1` | `TRAVEL_DISRUPTION_GENERAL`, `WEATHER_CHECK_TEMPERATURE` | `GET /api/miner/disruption?route_or_flight=...`<br>`GET /api/miner/temperature?location=...` | FAA NAS XML + AviationWeather METAR + NWS + Open-Meteo | [`yaml`](../../public/miners/skyclaim-faa-metar-v1.yaml) |
| **`6773`** *(runner-up)* | `skyclaim-frankfurter-fx-v1` | `FX_NOW_EUR/CAD/SEK`, `CURRENCY_EXCHANGE_CONVERT` | `GET /api/miner/fx?from_currency=...&to_currency=...&amount=...` | Frankfurter ECB (+ `open.er-api.com` fallback) | [`yaml`](../../public/miners/skyclaim-frankfurter-fx-v1.yaml) |

---

## 2. How to Check (Copy-Paste Smoke & Edge Tests)

```bash
# #6768 Crypto (sub-second, handles tickers & CoinGecko IDs)
curl -s "https://skyclaimpro.vercel.app/api/miner/crypto-price?asset=BTC"
curl -s "https://skyclaimpro.vercel.app/api/miner/crypto-price?asset=solana"
curl -i -s "https://skyclaimpro.vercel.app/api/miner/crypto-price?asset=FAKECOINXYZ99"  # expect 404

# #6767 CVE (case-insensitive, strict format validation)
curl -s "https://skyclaimpro.vercel.app/api/miner/cve?cve_id=CVE-2024-3094"
curl -s "https://skyclaimpro.vercel.app/api/miner/cve?cve_id=CVE-2020-1472"
curl -i -s "https://skyclaimpro.vercel.app/api/miner/cve?cve_id=log4shell"              # expect 400

# #6772 Disruption & Temperature
curl -s "https://skyclaimpro.vercel.app/api/miner/disruption?route_or_flight=JFK"
curl -s "https://skyclaimpro.vercel.app/api/miner/temperature?location=Lndn"           # fuzzy match -> London
curl -i -s "https://skyclaimpro.vercel.app/api/miner/disruption?route_or_flight=LHR"  # non-US scope

# #6773 FX
curl -s "https://skyclaimpro.vercel.app/api/miner/fx?from_currency=USD&to_currency=EUR&amount=100"
curl -i -s "https://skyclaimpro.vercel.app/api/miner/fx?from_currency=USD&to_currency=ZZZ&amount=50"

# Full fleet health & YAML validation
curl -s "https://skyclaimpro.vercel.app/api/health"
npx tsx part2/scripts/validate-yamls.ts
```

---

## 3. Live Stress-Test Results (26 Dec — Messy Inputs)

| Miner | Case | Live Result (pre-deploy) | Status / Fix Applied Locally |
| :--- | :--- | :--- | :--- |
| **`6768`** Crypto | `BTC`, `eth`, `solana`, `bitcion`, `FAKECOINXYZ99`, missing | `200` (852–967ms), `404` on typos/fake, `400` on missing | **Pass** — fastest & cleanest miner |
| **`6767`** CVE | `CVE-2024-3094`, `cve-2021-44228`, `CVE-2099-99999`, `CVEE-...`, `log4shell` | `200` (846–909ms), `404` nonexistent, `400` invalid | **Bug fixed locally:** prod returned `5.5` for `CVE-2020-1472`; [`app/api/miner/cve/route.ts`](../../app/api/miner/cve/route.ts) now prefers `nvd@nist.gov` / `Primary` (`10.0`) |
| **`6772`** Disruption | `JFK`, `jfk  `, `BA178`, `New York`, `ZZZ999`, `Atlatna`, `LHR`, missing | `200` (1.0–5.9s), `400` on `ZZZ999`/`Atlatna`/missing, **`503` on `LHR` (7.7s)** | **Bug fixed locally:** [`app/api/miner/disruption/route.ts`](../../app/api/miner/disruption/route.ts) scopes FAA NAS to US airports (`K/P/T`), returns `422` if non-US METAR unavailable, caches FAA XML 60s, 4.5s timeout |
| **`6772`** Temp | `London`, `Lndn`, `NarniaCity999`, `JFK`, missing | `200` (London 0.9s, `Lndn` fuzzy 2.7s, JFK 5.7s), `404` fake, `400` missing | **Pass** (cold `JFK` NWS call slow at 5.7s) |
| **`6773`** FX | `USD→EUR 100`, `amount=abc`, `amount=-100`, `USD→ZZZ`, missing | `200` (1.0s), `400` bad/missing amount, **`502` on `ZZZ`** | **Bug fixed locally:** [`app/api/miner/fx/route.ts`](../../app/api/miner/fx/route.ts) now returns `404` for unsupported currency pairs |

---

## 4. Where It Fails (Known Limits)
- **Live deploy:** All 3 route fixes (`cve` `CVE-2020-1472` → `10.0`, `disruption` `LHR` → `200`, `fx` `USD→ZZZ` → `404`) are deployed and verified live on `https://skyclaimpro.vercel.app` (26 Dec, 31/31 checks passed).
- **No typo correction on `disruption` or `crypto`:** `Atlatna` returns `400` and `bitcion` returns `404` (fail-closed rather than guessing silently).
- **FAA NAS scope:** Real-time disruption advisories cover **US airports only** (`K`/`P`/`T` ICAO prefixes); international hubs rely on METAR when available or return `422`.
- **External consumption:** Still needs independent third-party users calling `#6768`, `#6767`, and `#6772` via Telegraph/Anjoman before `2027-01-01T23:59Z`.
- **All 16 miners active (`2026-12-29`):** `#6770` (`skyclaim-espn-sports-v1`) cleared pending status and is now `active` / `routable=true`.
