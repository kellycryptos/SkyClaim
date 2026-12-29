# Telegraph Season II · Part 2 — Master Execution & Submission Guide

> **1-Page Judge & AI Agent Briefs:** [`docs/EVAL_BRIEF.md`](docs/EVAL_BRIEF.md) (Track 3 7 hardened intents) · [`docs/MINERS_BRIEF.md`](docs/MINERS_BRIEF.md) (Track 1 top 3 miners & live stress-test matrix)

## Live Summary (Verified on Sepolia & Devnode)

### Track 1 — Miners / Providers (`3 × $500`)
**16 distinct, real-data Miners (covering 28 canonical Intents across Missions 01–18)** deployed on `https://skyclaimpro.vercel.app` and registered on Ethereum Sepolia Diamond (`0x72a70e949362670Bf8bceAd24eFC5b8f950aa08b`):

| Reg ID | Slug | Canonical Intents | Live YAML URL | Sepolia TX |
|---:|---|---|---|---|
| `6764` | `skyclaim-air-storm-v1` | `AIR_QUALITY_INDEX_GENERAL`, `STORM_ALERT_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-air-storm-v1.yaml) | [`0x972fbd95...`](https://sepolia.etherscan.io/tx/0x972fbd952af00173a61c5c7d404acb0c8c294bf4d9818904f162be9ad6b707a9) |
| `6765` | `skyclaim-archive-wx-v1` | `WEATHER_FORECAST_VERIFY_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-archive-wx-v1.yaml) | [`0x2cbc87f8...`](https://sepolia.etherscan.io/tx/0x2cbc87f848bd7f7426174d12ba07c72377cae54be3cd249346b8129ec4db7f52) |
| `6766` | `skyclaim-clinical-trials-v1` | `RESEARCH_QUERY_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-clinical-trials-v1.yaml) | [`0x377e088f...`](https://sepolia.etherscan.io/tx/0x377e088f5ece7413469fee06671b23e1bd4297c693bde648323e9dfb50682ed7) |
| `6767` | `skyclaim-cve-nvd-osv-v1` | `CVE_LOOKUP_CVSS`, `VULNERABILITY_TRIAGE_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-cve-nvd-osv-v1.yaml) | [`0x7d412f99...`](https://sepolia.etherscan.io/tx/0x7d412f99597027db3d896d014f4913ef565be201d72c83298b970d356532b48f) |
| `6768` | `skyclaim-defillama-crypto-v1` | `CRYPTO_PRICE_USD` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-defillama-crypto-v1.yaml) | [`0xf9b3ff0f...`](https://sepolia.etherscan.io/tx/0xf9b3ff0f9b67999661a66aea3ca4746b16f7fe58ab201ef0298d04ec460f90cb) |
| `6769` | `skyclaim-dns-ip-v1` | `DNS_RECORD_LOOKUP_GENERAL`, `IP_GEOLOCATION_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-dns-ip-v1.yaml) | [`0x4468c1ae...`](https://sepolia.etherscan.io/tx/0x4468c1ae7e09360dee9e7d5f6bc2b8fd22b1f1ae630224011a2d52c7acea2bc1) |
| `6770` | `skyclaim-espn-sports-v1` | `SPORTS_SCORE_GENERAL`, `GAME_RESULT_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-espn-sports-v1.yaml) | [`0xbe05139c...`](https://sepolia.etherscan.io/tx/0xbe05139cc498ffc2c6b3e591289eaae375abff023131851e5147f53bfc4bdbd2) |
| `6771` | `skyclaim-evm-gas-tx-v1` | `GAS_PRICE_GENERAL`, `ONCHAIN_TX_LOOKUP_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-evm-gas-tx-v1.yaml) | [`0xe374a408...`](https://sepolia.etherscan.io/tx/0xe374a4085a4f782a2f33250c957e0398475057e893a893c4e22af1ed171f4dda) |
| `6772` | `skyclaim-faa-metar-v1` | `TRAVEL_DISRUPTION_GENERAL`, `WEATHER_CHECK_TEMPERATURE` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-faa-metar-v1.yaml) | [`0x899d6c04...`](https://sepolia.etherscan.io/tx/0x899d6c0444e2c24622faa33d0b5f863be79602e423fa2f400ed1f24156db0a90) |
| `6773` | `skyclaim-frankfurter-fx-v1` | `FX_NOW_EUR`, `FX_NOW_CAD`, `FX_NOW_SEK`, `CURRENCY_EXCHANGE_CONVERT` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-frankfurter-fx-v1.yaml) | [`0x9e388358...`](https://sepolia.etherscan.io/tx/0x9e38835863a812b3dfd9c714259e7b882e92f1c501a86527cb4c5a0299f3bcb3) |
| `6774` | `skyclaim-gleif-corp-v1` | `CORPORATE_REGISTRY_LOOKUP_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-gleif-corp-v1.yaml) | [`0x6def33d7...`](https://sepolia.etherscan.io/tx/0x6def33d7f7df69c84b45dc55df8ca4b73344e0c70e5abfe4c34587f68963ea7c) |
| `6775` | `skyclaim-onchain-rpc-v1` | `ONCHAIN_METRIC_VERIFY_GENERAL`, `WALLET_BALANCE_CHECK_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-onchain-rpc-v1.yaml) | [`0x4daddfd3...`](https://sepolia.etherscan.io/tx/0x4daddfd3b4c98c9e64c5e18cd8cf6fd56d778d589e7c647432f9f92a07a9271d) |
| `6776` | `skyclaim-scholar-epmc-v1` | `ACADEMIC_SEARCH_GENERAL`, `RESEARCH_SYNTHESIS_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-scholar-epmc-v1.yaml) | [`0xd6bd6e12...`](https://sepolia.etherscan.io/tx/0xd6bd6e12f2996f0bf1dc578f3bb8b3ffb0a756e3bb0b1b589a08e65f398b1c75) |
| `6777` | `skyclaim-tls-cert-v1` | `SSL_VERIFICATION_CERT` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-tls-cert-v1.yaml) | [`0x624689ba...`](https://sepolia.etherscan.io/tx/0x624689ba8ba9d1f4b3d2db6984d3a1b4a0ad04c3ca043936ae094ff6dc7838d3) |
| `6778` | `skyclaim-url-phish-v1` | `URL_SCAN_VERDICT`, `URL_SAFE_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-url-phish-v1.yaml) | [`0x625288a5...`](https://sepolia.etherscan.io/tx/0x625288a5a049c25f3fa0715d2c11dbfd8430e7e0769791a3dfedda020390adcc) |
| `6779` | `skyclaim-worldbank-macro-v1` | `MACRO_ECONOMIC_INDICATOR_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-worldbank-macro-v1.yaml) | [`0xf3b80082...`](https://sepolia.etherscan.io/tx/0xf3b800824cd473cb62883f6830f7030c979ab00c5adb0ca1b25eef5e5954b3fc) |

### Track 3 — Evaluation Pool Material (`3 × $200`)
- Local repository evaluation corpus (`part2/eval/*.jsonl`): **`600` preference pairs** (explicitly labeled `provenance.source_kind: "synthetic"`, including hardened immutable batches across 7 intents uploaded live on 26 Dec with `0` `material_check` rejections: `WEATHER_FORECAST_VERIFY_GENERAL`, `CVE_LOOKUP_CVSS`, `ONCHAIN_TX_LOOKUP_GENERAL`, `CROSS_CHAIN_STATE_VERIFY_GENERAL`, `REGULATORY_FILING_MONITOR_GENERAL`, `THREAT_INTELLIGENCE_INDICATOR`, and `SSL_VERIFICATION_CERT`) plus **`15` public zero-key `truth_source` files**.
- Devnode state under `0x5392fa51f3A62A10Eba58f11a477d457fc81575c` (live `GET /api/evalpool/submissions/mine?limit=2000`, `2026-12-27`): **`561` qualifying rows (`556` `eligible` + `5` `admitted`) out of `974` uploaded** across `34` canonical Intents (`293` `quarantine` [`needs_review`], `89` `rejected` [`54` `near_duplicate`, `35` `off_intent`], `31` `superseded` [`duplicate_case`]). *(Anjoman submission snapshot at `2026-12-27T06:08Z` predated the final 25 rows.)*

### Track 2 — Evaluator Adapters (`3 × $250`)
- **Live Status (`2026-12-29`):** Previous registrations **`#2181`–`#2183` were rejected** (`0/3` live) after Telegraph upgraded to **ABI 4 / memory64** (`foundation_engine.wasm` SHA-256 `95436331aebd81ba5db9c21aa77fdf338cafbe270d574dd1299ab98a82f369bf`, `2026-12-28`):
  - `2181` `TRAVEL_DISRUPTION` — `27/29` (`93.1%`) vs incumbent `#1729` at `28/29` (`96.6%`)
  - `2182` `ENTITY_EXTRACTION` — remote score mismatch `0xc064fc70` vs `0xc064fab6` (`diff 0.000105381 > 1e-04`, engine drift `7927d9c8` vs `95436331`)
  - `2183` `CONTRACT_OBLIGATION_AUDIT` — `26/30` (`86.7%`) vs incumbent `#1798` at `27/30` (`90.0%`)
- **Pivot to Winnable ABI 4 Targets:** See [`part2/TRACK2_WIN_PLAN.md`](TRACK2_WIN_PLAN.md). All Dockerfiles, `setup_instabox.sh`, `train_and_serve.sh`, `serve_proxy.py`, and [`retrain_adapters_colab.ipynb`](adapter-kit/retrain_adapters_colab.ipynb) are upgraded to ABI 4 (`95436331...`), paired with 4 new gate-verified datasets (`part2/scripts/build-adapter-data-v4.py`, `leak=0.000`, `length_shortcut<=0.52`, `surface_probe<=0.50`) targeting the weakest live champions:
  - `CODE_GENERATION` (`#1552`, `19/30 = 63.3%` on `2026-12-29`)
  - `URL_SCAN` (`#2122`, `18/27 = 66.7%` on `2026-12-28`)
  - `VULNERABILITY_TRIAGE` (`#1439`, `24/30 = 80.0%`, foundation `40.7%`)
  - `PLAGIARISM_DETECTION` (bonus: `#2169`, `20/28 = 71.4%` on `2026-12-29`)
- **Superseded / Dead Tunnel Cleanup:**
  - `#2128`–`#2130` (old dead `trycloudflare.com` tunnel) withdrawn from Anjoman (`HTTP 204` × 3) and deregistered on Sepolia (`2128` `tx 0xa6848de6054e78875a76aab8cc1ee463708119f3485b41a381b918a07af5bb61`, `2129` `tx 0xc99b0a9bb47d9935340dd3f040817670a136746137c6cc71942df4bf99846a2d`, `2130` `tx 0xb16746b4a735d7cc71bc11dd4f1bec1213bf1bca9aa6cb384a7905d0ce355540`).
  - Initial test registrations `#2125`–`#2127` were withdrawn from Anjoman (`HTTP 204`) and deregistered on Sepolia (`2125` `tx 0xbfe987e5026c8742d2f50a2b969d8df6cf4e1fb8105b063c743a2781d8e9f50d`, `2126` `tx 0xd0c54f5cbebf57a2c8e0cbfaddc9a591b79b79e71450076f8879fbafedf6d6d4`, `2127` `tx 0xdd1cf35ae91ab2c3b190b83b2aec760d9eca7833952b56b680e25eed5808bcf1`).

### Hackathon Submission Status (Live Verified)
- **Account:** `0x5392fa51f3A62A10Eba58f11a477d457fc81575c` (`userId: b3e18164-3d7b-4d24-b8c5-5a45ca281091`, SIWE wallet-verified on `anjoman.ai`)
- **Submitted & Saved on Telegraph Backend (`POST /hackathon/signed/submissions/list` -> `53` entries, zero duplicates):**
  - **Track 1 (`MINER`):** `16/16` (`6764`–`6779`) — all `HTTP 201` (live devnode check `2026-12-29`: **`16/16` miners `active`**, **`23` approved intents**, **`1` rejected** [`#6764` `AIR_QUALITY_INDEX_GENERAL`, `1/4` from `2026-12-26` — geocoding fix verified live on Vercel for London/Tokyo/Delhi/Sao Paulo/Lagos/LA, awaiting regrade], **`4` inconclusive** [`#6770` `SPORTS_SCORE_GENERAL`, `#6771` `ONCHAIN_TX_LOOKUP_GENERAL`, `#6775` `ONCHAIN_METRIC_VERIFY_GENERAL`, `#6776` `RESEARCH_SYNTHESIS_GENERAL` — all `routable=true`])
  - **Track 2 (`WASM`):** `#2181`–`#2183` rejected on `2026-12-29` (`0/3` live; old `#2125`–`#2130` deregistered). Follow [`TRACK2_WIN_PLAN.md`](TRACK2_WIN_PLAN.md) to train, ABI-4 verify, host on InstaBox, and register the new winning set (`CODE_GENERATION`, `URL_SCAN`, `VULNERABILITY_TRIAGE` + optional `PLAGIARISM_DETECTION`).
  - **Track 3 (`EVAL`):** `34/34` unique representative intent batches covering **`561` qualifying eval rows (`556` `eligible` + `5` `admitted`) out of `974` uploaded** (`293` `quarantine`, `89` `rejected`, `31` `superseded`; live devnode `2026-12-27`) across `34` canonical Intents — all `HTTP 201` (no hash collisions)
  - **GitHub Mission Issues (`telegraphprotocol/bounties`):** Starred `bounties` + `telegraph-mcp`; `/claim` and `/submit` confirmed by bounty-bot on all `18/18` Mission Issues (`#189`–`#203`, `#266`–`#268`).
  - Duplicate check cleanup: deregistered accidental `6789` (`tx 0xa78055f382b2ba07e4900ce7a2b617659c1495b8333d9b68cbbfd6e526a5edaf`) plus old WASMs `#2125`–`#2130`.

### Remaining Manual / Operational Actions (Before `2027-01-01T23:59:00Z`)
1. **Run Track 2 Win Plan Today (`2026-12-29`):** Train the 4 new ABI 4 adapters in [`retrain_adapters_colab.ipynb`](adapter-kit/retrain_adapters_colab.ipynb), push weights to `part2/adapters-live/`, re-run `setup_instabox.sh` on InstaBox, and register with `part2/scripts/register-wasm.ts` per [`TRACK2_WIN_PLAN.md`](TRACK2_WIN_PLAN.md).
2. **Drive External Miner Consumption:** All 16 miners are now `active` (`routable=true`). Invite independent external users to call your strongest active miners (`#6772`, `#6768`, `#6767`, `#6773`, `#6764`).
3. **Track 4 (Optional Smart Contract Security):** Separate `$150` private GitHub advisory channel per Section 10 of the Part 2 rules (audit workspace is local/gitignored and not part of this repository).
4. **View Everything in `anjoman.ai` UI:** Connect MetaMask (`0x5392fa51f3A62A10Eba58f11a477d457fc81575c`) and click **Sign in with wallet** on `https://anjoman.ai` — **My registrations** and **My submissions** display all `16` Miners, `3` WASM Adapters, and `53` Hackathon entries.
