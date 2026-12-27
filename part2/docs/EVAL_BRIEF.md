# Track 3 · Eval Pool Brief (7 Hardened Zero-Key Intents)

**Submitter:** `0x5392fa51f3A62A10Eba58f11a477d457fc81575c` · **Devnode:** `https://devnode.telegraphprotocol.com` · **Target Floor:** `≥ 70/100` overall, `≥ 28/40` measurement validity  
**Focus:** 7 immutable/canonical, zero-key, independently reproducible intents built/rebuilt on **2026-12-26** with balanced hard negatives, identical JSON schemas, and zero near-duplicate prompts (Jaccard ≥ 0.75 = `0`).

---

## 1. What Each Entry Does & Live `material_check` Status

| Intent | File | Rows | Live `material_check` (26 Dec) | SHA256 (uploaded) | Ground-Truth Source |
| :--- | :--- |---:| :--- | :--- | :--- |
| **`CVE_LOOKUP_CVSS`** *(primary showcase)* | [`part2/eval/cve-lookup-live.jsonl`](../eval/cve-lookup-live.jsonl) | 30 | **`accepted: 30` + `1` fix; `10` of `30` rows spot-checked against live NVD 2.0 (27 Dec, all 10 matched)** | `038be088...aa6b` / `06d5dd72...f6d9` | NIST NVD 2.0 (`services.nvd.nist.gov`) |
| **`ONCHAIN_TX_LOOKUP_GENERAL`** *(primary showcase)* | [`part2/eval/tx-rpc-live.jsonl`](../eval/tx-rpc-live.jsonl) | 30 | **`accepted: 30`; `10` of `30` rows spot-checked against live Ethereum/Base/Polygon RPCs (27 Dec, all 10 matched)** | `88cacdd4...8625` | Ethereum, Base & Polygon public RPCs |
| **`WEATHER_FORECAST_VERIFY_GENERAL`** *(format review pending)* | [`part2/eval/weather-verify-live.jsonl`](../eval/weather-verify-live.jsonl) | 30 | **`27` `off_intent` on devnode (27 Dec)** — pause uploads until question format fixed | `c6f53c99...fa38` | Open-Meteo Archive (`archive-api.open-meteo.com`) |
| **`CROSS_CHAIN_STATE_VERIFY_GENERAL`** *(P10, new)* | [`part2/eval/cross-chain-state-live.jsonl`](../eval/cross-chain-state-live.jsonl) | 30 | **`accepted: 30, admitted: 1, rejected: 0`** *(first admitted row on network)* | `9b65f93b...f56a` | Finalized Ethereum, Base, Arbitrum & Optimism RPCs |
| **`REGULATORY_FILING_MONITOR_GENERAL`** *(P8, new)* | [`part2/eval/regulatory-edgar-live.jsonl`](../eval/regulatory-edgar-live.jsonl) | 30 | **`accepted: 30, complete: 13/17, admitted: 13, rejected: 0`** *(first 13 admitted)* | `6029dd43...f4e9` | SEC EDGAR (`data.sec.gov/submissions/CIK*.json`) |
| **`THREAT_INTELLIGENCE_INDICATOR`** *(`hybrid`, new)* | [`part2/eval/threat-intel-live.jsonl`](../eval/threat-intel-live.jsonl) + [`truth_source`](../eval/ts-feodo-threat_intelligence_indicator.jsonl) | 30 + 1 | **`accepted: 31, admitted: 3` (`6` net), `rejected: 0`** | `bcfd8cd9...f15c` / `22e815a2...ad9fe` | abuse.ch Feodo Tracker + Spamhaus DROP + DNS/RFC5737 |
| **`SSL_VERIFICATION_CERT`** *(`deterministic`, upgrade)* | [`part2/eval/ssl-tls-hardened-live.jsonl`](../eval/ssl-tls-hardened-live.jsonl) | 28 | **`accepted: 28, pending: 28, rejected: 0`** | `f5935f10...fdae` | Live TLS handshakes (`15` valid + `13` `badssl.com` failures) |

### Anti-Shortcut Design
- **`WEATHER_FORECAST_VERIFY_GENERAL`:** True forecast-verification rubric (`15` `verified: true` / `15` `verified: false`) under explicit `±2.0°C` / `±1.0 mm` tolerance. Uses real nearby-date archive observations (`±5..14d`) as distractors; identical JSON keys across `chosen` and `rejected`.
- **`CVE_LOOKUP_CVSS`:** Exact real NIST NVD English description preserved on `30/30` `rejected` rows (`0` boilerplate). Score errors balanced (`14` higher / `16` lower after fixing `CVE-2020-1472`); uses alternate real NVD CVSS metrics where available.
- **`ONCHAIN_TX_LOOKUP_GENERAL`:** `10` Ethereum + `10` Base + `10` Polygon across **`30` unique blocks** (`18` success, **`12` real reverted** in `chosen`). Negatives mix status flips (`12`), block shifts (`9`: `3` up / `6` down), and real same-block sibling `gas_used` swaps (`9`: `5` up / `4` down).
- **`CROSS_CHAIN_STATE_VERIFY_GENERAL`:** `15` `consistent: true` / `15` `consistent: false` finalized header pairs across Ethereum, Base, Arbitrum, and Optimism. Hard negatives rotate 1-nibble `stateRoot` mutations, cross-chain root swaps, and adjacent real block shifts (`maxJaccard=0.615`, `near75=0`).
- **`REGULATORY_FILING_MONITOR_GENERAL`:** `30` immutable SEC EDGAR `10-K`, `10-Q`, and `8-K` filings across 15 major US issuers. Hard negatives mix `filingDate` ↔ `reportDate` swaps, sibling `accessionNumber` URLs, and wrong form/item codes (`maxJaccard=0.310`, `near75=0`).
- **`THREAT_INTELLIGENCE_INDICATOR` (`hybrid`):** `15` live Feodo Tracker C2 / Spamhaus DROP indicators vs `15` benign public DNS resolvers & RFC 5737 reserved ranges, paired with a zero-key `truth_source` YAML (`maxJaccard=0.357`, `near75=0`).
- **`SSL_VERIFICATION_CERT` (`deterministic`):** `15` valid HTTPS domains vs `13` live-verified `badssl.com` TLS failure hosts (`expired`, `wrong.host`, `self-signed`, etc.) preserving real issuer and expiry metadata (`maxJaccard=0.231`, `near75=0`).

---

## 2. How to Verify (Judge & AI Agent Commands)

```bash
# Validate signing, bounds, and distinctness locally (no upload, no gas)
npx tsx part2/scripts/evalpool.ts submit WEATHER_FORECAST_VERIFY_GENERAL part2/eval/weather-verify-live.jsonl --dry-run
npx tsx part2/scripts/evalpool.ts submit CVE_LOOKUP_CVSS part2/eval/cve-lookup-live.jsonl --dry-run
npx tsx part2/scripts/evalpool.ts submit ONCHAIN_TX_LOOKUP_GENERAL part2/eval/tx-rpc-live.jsonl --dry-run
npx tsx part2/scripts/evalpool.ts submit CROSS_CHAIN_STATE_VERIFY_GENERAL part2/eval/cross-chain-state-live.jsonl --dry-run
npx tsx part2/scripts/evalpool.ts submit REGULATORY_FILING_MONITOR_GENERAL part2/eval/regulatory-edgar-live.jsonl --dry-run
npx tsx part2/scripts/evalpool.ts submit THREAT_INTELLIGENCE_INDICATOR part2/eval/threat-intel-live.jsonl --dry-run
npx tsx part2/scripts/evalpool.ts submit THREAT_INTELLIGENCE_INDICATOR part2/eval/ts-feodo-threat_intelligence_indicator.jsonl --dry-run
npx tsx part2/scripts/evalpool.ts submit SSL_VERIFICATION_CERT part2/eval/ssl-tls-hardened-live.jsonl --dry-run

# Inspect our submitted rows directly from Telegraph devnode
npx tsx part2/scripts/evalpool.ts mine CVE_LOOKUP_CVSS
npx tsx part2/scripts/evalpool.ts mine ONCHAIN_TX_LOOKUP_GENERAL
npx tsx part2/scripts/evalpool.ts mine WEATHER_FORECAST_VERIFY_GENERAL
npx tsx part2/scripts/evalpool.ts mine CROSS_CHAIN_STATE_VERIFY_GENERAL
npx tsx part2/scripts/evalpool.ts mine REGULATORY_FILING_MONITOR_GENERAL
npx tsx part2/scripts/evalpool.ts mine THREAT_INTELLIGENCE_INDICATOR

# Reproduce fresh rows from live immutable APIs
npx tsx part2/scripts/rebuild-top3-eval.ts
npx tsx part2/scripts/build-rare-eval.ts && npx tsx part2/scripts/diversify-rare-eval.ts
```

Every row contains a pinned `provenance.source_url` (exact lat/lon/date URL, exact `cveId` URL, or exact block-explorer `/tx/<hash>` URL) so any evaluator can spot-check ground truth in one click.

---

## 3. Where It Fails (Known Limits)
- **Provenance label:** All script-generated rows are honestly labeled `provenance.source_kind: "synthetic"` (not `human`), signed by `0x5392fa51f3A62A10Eba58f11a477d457fc81575c`.
- **Earlier `CVE-2020-1472` duplicate on devnode:** Initial `CVE_LOOKUP_CVSS` upload picked Microsoft's secondary CVSS `5.5` instead of NVD's `10.0`. The corrected `10.0` row was uploaded separately (`accepted: 1`); the older `5.5` row remains in devnode history unless superseded.
- **`needs_review` items:** Devnode's automated checker flagged 6–7 rows per intent solely because it cannot verify external URL reachability (`archive-api.open-meteo.com`, `services.nvd.nist.gov`, mainnet tx hashes) without live egress.
- **Older batches / known weak sets (do not showcase without rebuilding):**
  - `TRAVEL_DISRUPTION_GENERAL` (60-row balanced set): only 12 underlying weather reports, and delay-minute labels cannot be derived from the report alone.
  - `CONTRACT_OBLIGATION_AUDIT_GENERAL` (60-row balanced set): only 12 requirements / 12 records reworded; 36 rejected answers quote evidence not present in the prompt.
  - `ENTITY_EXTRACTION_GENERAL` (60-row balanced set): subtle offset errors, but only 11 prompt shapes (`38` `near_duplicate` rejections on devnode).
  - `RESEARCH_QUERY_GENERAL` (`clinical-trials-live.jsonl`): contains obviously synthetic titles in some negatives.
  - `AIR_QUALITY_INDEX_GENERAL`, `URL_SAFE_GENERAL`, and `WALLET_BALANCE_CHECK_GENERAL` (23 rows total): rejected JSON schemas fixed **in the repo only** on 27 Dec to match `chosen` keys 1:1 with one changed claim per row (linked fields move together); **not re-uploaded — the devnode still holds the earlier versions**.
- **Duplicate-case behavior on devnode (verified `2026-12-27`):** Re-uploading a modified row with the same `case_id` leaves the **earlier** row active and marks the **newer** upload `superseded` (`reason_code: "duplicate_case"`). Check with organizers before re-uploading corrected versions of existing cases.
- **Provenance & quarantine (`2026-12-27`):** Across `974` uploaded rows, `58.7%` of `unverified` non-superseded/non-rejected rows were quarantined (`280` `needs_review`) vs `3.4%` of `attested` rows (`13`). Pause bulk `unverified` uploads.
- **`rebuild-top3-eval.ts` drift note:** Final prompt-diversification pass (`near75 = 0`) and `CVE-2020-1472` fix were applied after the initial fetch.
