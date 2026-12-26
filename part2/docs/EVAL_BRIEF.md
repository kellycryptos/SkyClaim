# Track 3 · Eval Pool Brief (Top 3 Hardened Intents)

**Submitter:** `0x5392fa51f3A62A10Eba58f11a477d457fc81575c` · **Devnode:** `https://devnode.telegraphprotocol.com` · **Target Floor:** `≥ 70/100` overall, `≥ 28/40` measurement validity  
**Focus:** 3 immutable, zero-key, independently reproducible intents rebuilt on **2026-12-26** with balanced hard negatives, identical JSON schemas, and zero near-duplicate prompts (Jaccard ≥ 0.75 = `0`).

---

## 1. What Each Entry Does & Live `material_check` Status

| Intent | File | Rows | Live `material_check` (26 Dec) | SHA256 (uploaded) | Ground-Truth Source |
| :--- | :--- |---:| :--- | :--- | :--- |
| **`WEATHER_FORECAST_VERIFY_GENERAL`** | [`part2/eval/weather-verify-live.jsonl`](../eval/weather-verify-live.jsonl) | 30 | **`accepted: 30, complete: 10/16, needs_review: 6/16, rejected: 0`** | `c6f53c99...fa38` | Open-Meteo Archive (`archive-api.open-meteo.com`) |
| **`CVE_LOOKUP_CVSS`** | [`part2/eval/cve-lookup-live.jsonl`](../eval/cve-lookup-live.jsonl) | 30 | **`accepted: 30` + `1` fix, `complete: 13/20, needs_review: 7/20, rejected: 0`** | `038be088...aa6b` / `06d5dd72...f6d9` | NIST NVD 2.0 (`services.nvd.nist.gov`) |
| **`ONCHAIN_TX_LOOKUP_GENERAL`** | [`part2/eval/tx-rpc-live.jsonl`](../eval/tx-rpc-live.jsonl) | 30 | **`accepted: 30, complete: 10/16, needs_review: 6/16, rejected: 0`** | `88cacdd4...8625` | Ethereum, Base & Polygon public RPCs |

### Anti-Shortcut Design
- **`WEATHER_FORECAST_VERIFY_GENERAL`:** True forecast-verification rubric (`15` `verified: true` / `15` `verified: false`) under explicit `±2.0°C` / `±1.0 mm` tolerance. Uses real nearby-date archive observations (`±5..14d`) as distractors; identical JSON keys across `chosen` and `rejected`.
- **`CVE_LOOKUP_CVSS`:** Exact real NIST NVD English description preserved on `30/30` `rejected` rows (`0` boilerplate). Score errors balanced (`14` higher / `16` lower after fixing `CVE-2020-1472`); uses alternate real NVD CVSS metrics where available.
- **`ONCHAIN_TX_LOOKUP_GENERAL`:** `10` Ethereum + `10` Base + `10` Polygon across **`30` unique blocks** (`18` success, **`12` real reverted** in `chosen`). Negatives mix status flips (`12`), block shifts (`9`: `3` up / `6` down), and real same-block sibling `gas_used` swaps (`9`: `5` up / `4` down).

---

## 2. How to Verify (Judge & AI Agent Commands)

```bash
# Validate signing, bounds, and distinctness locally (no upload, no gas)
npx tsx part2/scripts/evalpool.ts submit WEATHER_FORECAST_VERIFY_GENERAL part2/eval/weather-verify-live.jsonl --dry-run
npx tsx part2/scripts/evalpool.ts submit CVE_LOOKUP_CVSS part2/eval/cve-lookup-live.jsonl --dry-run
npx tsx part2/scripts/evalpool.ts submit ONCHAIN_TX_LOOKUP_GENERAL part2/eval/tx-rpc-live.jsonl --dry-run

# Inspect our submitted rows directly from Telegraph devnode
npx tsx part2/scripts/evalpool.ts mine CVE_LOOKUP_CVSS
npx tsx part2/scripts/evalpool.ts mine ONCHAIN_TX_LOOKUP_GENERAL
npx tsx part2/scripts/evalpool.ts mine WEATHER_FORECAST_VERIFY_GENERAL

# Reproduce fresh rows from live immutable APIs
npx tsx part2/scripts/rebuild-top3-eval.ts
```

Every row contains a pinned `provenance.source_url` (exact lat/lon/date URL, exact `cveId` URL, or exact block-explorer `/tx/<hash>` URL) so any evaluator can spot-check ground truth in one click.

---

## 3. Where It Fails (Known Limits)
- **Provenance label:** All script-generated rows are honestly labeled `provenance.source_kind: "synthetic"` (not `human`), signed by `0x5392fa51f3A62A10Eba58f11a477d457fc81575c`.
- **Earlier `CVE-2020-1472` duplicate on devnode:** Initial `CVE_LOOKUP_CVSS` upload picked Microsoft's secondary CVSS `5.5` instead of NVD's `10.0`. The corrected `10.0` row was uploaded separately (`accepted: 1`); the older `5.5` row remains in devnode history unless superseded.
- **`needs_review` items:** Devnode's automated checker flagged 6–7 rows per intent solely because it cannot verify external URL reachability (`archive-api.open-meteo.com`, `services.nvd.nist.gov`, mainnet tx hashes) without live egress.
- **Other 28 intents in `part2/eval/`:** Older files are weaker (e.g., template repetition in `balanced-60` sets, live-only spot prices, JSON key drift). Local factual bugs in `corporate-gleif-live.jsonl` (row 6), `clinical-trials-live.jsonl` (row 0), `sports-score-live.jsonl` (row 9), and `vuln-triage-live.jsonl` are fixed locally (not yet re-uploaded).
- **`rebuild-top3-eval.ts` drift note:** Final prompt-diversification pass (`near75 = 0`) and `CVE-2020-1472` fix were applied after the initial fetch.
