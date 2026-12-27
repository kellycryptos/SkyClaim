# Telegraph Season II · Part 2 — Master Execution & Submission Guide

> **1-Page Judge & AI Agent Briefs:** [`docs/EVAL_BRIEF.md`](docs/EVAL_BRIEF.md) (Track 3 7 hardened intents) · [`docs/MINERS_BRIEF.md`](docs/MINERS_BRIEF.md) (Track 1 top 3 miners & live stress-test matrix)

## Live Summary (Verified on Sepolia & Devnode)

### Track 1 — Miners / Providers (`6 × $250`)
**16 distinct, real-data Miners (covering 28 canonical Intents across Missions 01–18)** deployed on `https://skyclaimpro.vercel.app` and registered on Ethereum Sepolia Diamond (`0x72a70e949362670Bf8bceAd24eFC5b8f950aa08b`):

| Reg ID | Slug | Canonical Intents | Live YAML URL | Sepolia TX |
|---:|---|---|---|---|
| `6764` | `skyclaim-air-storm-v1` | `AIR_QUALITY_INDEX_GENERAL`, `STORM_ALERT_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-air-storm-v1.yaml) | `0x972fbd952af00173a61c5c7d404acb0c8c294bf4d9818904f162be9ad6b707a9` |
| `6765` | `skyclaim-archive-wx-v1` | `WEATHER_FORECAST_VERIFY_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-archive-wx-v1.yaml) | `0x2cbc87f848bd7f7426174d12ba07c72377cae54be3cd249346b8129ec4db7f52` |
| `6766` | `skyclaim-clinical-trials-v1` | `RESEARCH_QUERY_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-clinical-trials-v1.yaml) | `0x377e088f5ece7413469fee06671b23e1bd4297c693bde648323e9dfb50682ed7` |
| `6767` | `skyclaim-cve-nvd-osv-v1` | `CVE_LOOKUP_CVSS`, `VULNERABILITY_TRIAGE_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-cve-nvd-osv-v1.yaml) | `0x7d412f99597027db3d896d014f4913ef565be201d72c83298b970d356532b48f` |
| `6768` | `skyclaim-defillama-crypto-v1` | `CRYPTO_PRICE_USD` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-defillama-crypto-v1.yaml) | `0xf9b3ff0f9b67999661a66aea3ca4746b16f7fe58ab201ef0298d04ec460f90cb` |
| `6769` | `skyclaim-dns-ip-v1` | `DNS_RECORD_LOOKUP_GENERAL`, `IP_GEOLOCATION_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-dns-ip-v1.yaml) | `0x4468c1ae7e09360dee9e7d5f6bc2b8fd22b1f1ae630224011a2d52c7acea2bc1` |
| `6770` | `skyclaim-espn-sports-v1` | `SPORTS_SCORE_GENERAL`, `GAME_RESULT_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-espn-sports-v1.yaml) | `0xbe05139cc498ffc2c6b3e591289eaae375abff023131851e5147f53bfc4bdbd2` |
| `6771` | `skyclaim-evm-gas-tx-v1` | `GAS_PRICE_GENERAL`, `ONCHAIN_TX_LOOKUP_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-evm-gas-tx-v1.yaml) | `0xe374a4085a4f782a2f33250c957e0398475057e893a893c4e22af1ed171f4dda` |
| `6772` | `skyclaim-faa-metar-v1` | `TRAVEL_DISRUPTION_GENERAL`, `WEATHER_CHECK_TEMPERATURE` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-faa-metar-v1.yaml) | `0x899d6c0444e2c24622faa33d0b5f863be79602e423fa2f400ed1f24156db0a90` |
| `6773` | `skyclaim-frankfurter-fx-v1` | `FX_NOW_EUR`, `FX_NOW_CAD`, `FX_NOW_SEK`, `CURRENCY_EXCHANGE_CONVERT` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-frankfurter-fx-v1.yaml) | `0x9e38835863a812b3dfd9c714259e7b882e92f1c501a86527cb4c5a0299f3bcb3` |
| `6774` | `skyclaim-gleif-corp-v1` | `CORPORATE_REGISTRY_LOOKUP_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-gleif-corp-v1.yaml) | `0x6def33d7f7df69c84b45dc55df8ca4b73344e0c70e5abfe4c34587f68963ea7c` |
| `6775` | `skyclaim-onchain-rpc-v1` | `ONCHAIN_METRIC_VERIFY_GENERAL`, `WALLET_BALANCE_CHECK_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-onchain-rpc-v1.yaml) | `0x4daddfd3b4c98c9e64c5e18cd8cf6fd56d778d589e7c647432f9f92a07a9271d` |
| `6776` | `skyclaim-scholar-epmc-v1` | `ACADEMIC_SEARCH_GENERAL`, `RESEARCH_SYNTHESIS_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-scholar-epmc-v1.yaml) | `0xd6bd6e12f2996f0bf1dc578f3bb8b3ffb0a756e3bb0b1b589a08e65f398b1c75` |
| `6777` | `skyclaim-tls-cert-v1` | `SSL_VERIFICATION_CERT` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-tls-cert-v1.yaml) | `0x624689ba8ba9d1f4b3d2db6984d3a1b4a0ad04c3ca043936ae094ff6dc7838d3` |
| `6778` | `skyclaim-url-phish-v1` | `URL_SCAN_VERDICT`, `URL_SAFE_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-url-phish-v1.yaml) | `0x625288a5a049c25f3fa0715d2c11dbfd8430e7e0769791a3dfedda020390adcc` |
| `6779` | `skyclaim-worldbank-macro-v1` | `MACRO_ECONOMIC_INDICATOR_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-worldbank-macro-v1.yaml) | `0xf3b800824cd473cb62883f6830f7030c979ab00c5adb0ca1b25eef5e5954b3fc` |

### Track 3 — Evaluation Pool Material (`3 × $200`)
- Local repository evaluation corpus (`part2/eval/*.jsonl`): **`600` preference pairs** (explicitly labeled `provenance.source_kind: "synthetic"`, including hardened immutable batches across 7 intents uploaded live on 26 Dec with `0` `material_check` rejections: `WEATHER_FORECAST_VERIFY_GENERAL`, `CVE_LOOKUP_CVSS`, `ONCHAIN_TX_LOOKUP_GENERAL`, `CROSS_CHAIN_STATE_VERIFY_GENERAL`, `REGULATORY_FILING_MONITOR_GENERAL`, `THREAT_INTELLIGENCE_INDICATOR`, and `SSL_VERIFICATION_CERT`) plus **`15` public zero-key `truth_source` files**.
- Devnode state under `0x5392fa51f3A62A10Eba58f11a477d457fc81575c` (verified `2026-12-26T17:30Z`): **`949` uploaded rows — `533` qualifying eval rows as of 26 Dec** (`516` eligible, `17` admitted, `311` quarantine, `83` rejected) across `34` canonical Intents; our new rare uploads immediately opened the first admitted rows on `REGULATORY_FILING_MONITOR_GENERAL` (`13`), `THREAT_INTELLIGENCE_INDICATOR` (`3` ours / `6` network), and `CROSS_CHAIN_STATE_VERIFY_GENERAL` (`1`). *(Earlier `2026-12-26T17:04Z` snapshot had `830` uploaded: `446` eligible, `68` admitted before rotation back to `eligible`.)*

### Track 2 — Evaluator Adapters (`3 × $250`)
- Trained & exported MiniCheck-DeBERTa-v3-Large LoRA (`lora-v2`, rank=8, alpha=16, max_tokens=512) evaluator adapters on Linux `x86_64` using `float_runtime.train_adapter` + `tools/minicheck/export_adapter.py`, verified bit-exact scoring with compiled Go `adapterexec` and `adapterbuild lora` (`stage1=true`).
- Upgraded non-leaky training (`120` pairs/family) and held-out unseen evaluation splits (`32` pairs/family) in [`part2/adapter-kit/data/`](adapter-kit/data/), with baseline benchmark tooling in [`part2/scripts/benchmark-adapter-baseline.py`](scripts/benchmark-adapter-baseline.py) and persistent hosting configs (`part2/adapter-kit/setup_instabox.sh`, `part2/Dockerfile`, `part2/cloudbuild.yaml`, `part2/hf-space/`).
- **Live Registered Adapter Set (`#2181`–`#2183`, serving live on InstaBox `https://8080-agrlm2lwzgbjvr4obpcc6gidkq.instabox.tech` — `3/3` routes verified `HTTP 200`, `LAZY_SWAP=1` serialized under `SWAP_LOCK`, bit-exact tensor payloads in `part2/adapters-live/` with spec-compliant `x-deployment` / `x-runnable-url` metadata):**
  - `2181` `TRAVEL_DISRUPTION` (`part2/adapters-live/TRAVEL_DISRUPTION.safetensors`, `score_hex=0xbfbbe9b2`) — `tx 0xe3a4f1c1171a65c2403042ff01847da8ce64fd664d4fd8b0b18c795d8a26ef34`
  - `2182` `ENTITY_EXTRACTION` (`part2/adapters-live/ENTITY_EXTRACTION.safetensors`, `score_hex=0xbfbc0a81`) — `tx 0x3d901945588fc7264bbc6b7377a3685f12b012c62c52c854ce7e04e1ca4ce9ea`
  - `2183` `CONTRACT_OBLIGATION_AUDIT` (`part2/adapters-live/CONTRACT_OBLIGATION_AUDIT.safetensors`, `score_hex=0xbfbfa0af`) — `tx 0x6a3f352373d0af7a8f969788a727426640ffb463ab2dc453465848fbfda136cf`
- **Superseded / Dead Tunnel Cleanup:**
  - `#2128`–`#2130` (old dead `trycloudflare.com` tunnel) withdrawn from Anjoman (`HTTP 204` × 3) and deregistered on Sepolia (`2128` `tx 0xa6848de6054e78875a76aab8cc1ee463708119f3485b41a381b918a07af5bb61`, `2129` `tx 0xc99b0a9bb47d9935340dd3f040817670a136746137c6cc71942df4bf99846a2d`, `2130` `tx 0xb16746b4a735d7cc71bc11dd4f1bec1213bf1bca9aa6cb384a7905d0ce355540`).
  - Initial test registrations `#2125`–`#2127` were withdrawn from Anjoman (`HTTP 204`) and deregistered on Sepolia (`2125` `tx 0xbfe987e5026c8742d2f50a2b969d8df6cf4e1fb8105b063c743a2781d8e9f50d`, `2126` `tx 0xd0c54f5cbebf57a2c8e0cbfaddc9a591b79b79e71450076f8879fbafedf6d6d4`, `2127` `tx 0xdd1cf35ae91ab2c3b190b83b2aec760d9eca7833952b56b680e25eed5808bcf1`).

### Hackathon Submission Status (Live Verified)
- **Account:** `0x5392fa51f3A62A10Eba58f11a477d457fc81575c` (`userId: b3e18164-3d7b-4d24-b8c5-5a45ca281091`, SIWE wallet-verified on `anjoman.ai`)
- **Submitted & Saved on Telegraph Backend (`POST /hackathon/signed/submissions/list` -> `53` entries, zero duplicates):**
  - **Track 1 (`MINER`):** `16/16` (`6764`–`6779`) — all `HTTP 201` (saved in `part2/evidence/hackathon-submissions.json`; as of `2026-12-26`: `15` active & routable [`6764`–`6769`, `6771`–`6779`], `1` pending [`6770`], `0` rejected)
  - **Track 2 (`WASM`):** `3/3` (`2181` `TRAVEL_DISRUPTION`, `2182` `ENTITY_EXTRACTION`, `2183` `CONTRACT_OBLIGATION_AUDIT`) — registered on Sepolia (`status=1`, live on InstaBox `https://8080-agrlm2lwzgbjvr4obpcc6gidkq.instabox.tech`); old `#2128`–`#2130` withdrawn (`HTTP 204` × 3) and deregistered; Anjoman re-submission completes once devnode indexes blocks `12421877+`
  - **Track 3 (`EVAL`):** `34/34` unique representative intent batches covering **533 qualifying eval rows as of 26 Dec** (`516` eligible + `17` admitted, `949` uploaded) across `34` canonical Intents — all `HTTP 201` (no hash collisions)
  - **GitHub Mission Issues (`telegraphprotocol/bounties`):** Starred `bounties` + `telegraph-mcp`; `/claim` and `/submit` confirmed by bounty-bot on all `18/18` Mission Issues (`#189`–`#203`, `#266`–`#268`).
  - Duplicate check cleanup: deregistered accidental `6789` (`tx 0xa78055f382b2ba07e4900ce7a2b617659c1495b8333d9b68cbbfd6e526a5edaf`) plus old WASMs `#2125`–`#2130`.

### Remaining Manual / Operational Actions (Before `2027-01-01T23:59:00Z`)
1. **Monitor InstaBox Adapter Hosting & Submit `#2181`–`#2183` to Anjoman:** Once `devnode` indexes `#2181`–`#2183`, run `submit-hackathon.ts --track=WASM` (old `#2128`–`#2130` already withdrawn & deregistered). Note InstaBox free sandboxes pause after 30 min idle and have a 120–480 min max run cap.
2. **Clear Pending Miner & Drive External Consumption:** Re-run `npx tsx part2/scripts/poll-and-test-miners-mcp.ts` once the 1 pending miner (`6770`, queued on `SPORTS_SCORE_GENERAL` / `GAME_RESULT_GENERAL`) clears validation, and invite independent external users to call your strongest active miners (`#6772`, `#6768`, `#6767`, `#6773`).
3. **Track 4 (Optional Smart Contract Security):** Separate `$150` private GitHub advisory channel per Section 10 of the Part 2 rules (audit workspace is local/gitignored and not part of this repository).
4. **View Everything in `anjoman.ai` UI:** Connect MetaMask (`0x5392fa51f3A62A10Eba58f11a477d457fc81575c`) and click **Sign in with wallet** on `https://anjoman.ai` — **My registrations** and **My submissions** display all `16` Miners, `3` WASM Adapters, and `53` Hackathon entries.
