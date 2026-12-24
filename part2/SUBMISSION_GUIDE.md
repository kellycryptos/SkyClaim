# Telegraph Season II · Part 2 — Master Execution & Submission Guide

## Live Summary (Verified on Sepolia & Devnode)

### Track 1 — Miners / Providers (`6 × $250`)
**16 distinct, real-data Miners (covering 28 canonical Intents across Missions 01–18)** deployed on `https://skyclaimpro.vercel.app` and registered on Ethereum Sepolia Diamond (`0x72a70e949362670Bf8bceAd24eFC5b8f950aa08b`):

| Reg ID | Slug | Canonical Intents | Live YAML URL | Sepolia TX |
|---:|---|---|---|---|
| `6764` | `skyclaim-air-storm-v1` | `AIR_QUALITY_INDEX_GENERAL`, `STORM_ALERT_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-air-storm-v1.yaml) | `0x4d10a1ba29d70c9e7ddcfc9f47a5bdd3a4f97c7baeb49fdab70e3a728fdac6f0` |
| `6765` | `skyclaim-archive-wx-v1` | `WEATHER_FORECAST_VERIFY_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-archive-wx-v1.yaml) | `0x345d77e7a772cd6a12dea45dee7b7c302af119b6538f2540d8390e13cc89e16b` |
| `6766` | `skyclaim-clinical-trials-v1` | `RESEARCH_QUERY_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-clinical-trials-v1.yaml) | `0x8e7f807a86749f1364cbba59893a8f00ece642e67925b8fd8cd927dca77ce805` |
| `6767` | `skyclaim-cve-nvd-osv-v1` | `CVE_LOOKUP_CVSS`, `VULNERABILITY_TRIAGE_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-cve-nvd-osv-v1.yaml) | `0xe35bb8f9ae40681bfdc800f3d11a80d375c97699680081a90ad257e05b6ee6b7` |
| `6768` | `skyclaim-defillama-crypto-v1` | `CRYPTO_PRICE_USD` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-defillama-crypto-v1.yaml) | `0x60d165c87c7b916b4201e200b221c10943d3fd7ee8043ed4a4a1006fe1333823` |
| `6769` | `skyclaim-dns-ip-v1` | `DNS_RECORD_LOOKUP_GENERAL`, `IP_GEOLOCATION_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-dns-ip-v1.yaml) | `0x99f514671f8989887315545a67d08f7196f57a2bd371f5655805ba4d4c5e5ff3` |
| `6770` | `skyclaim-espn-sports-v1` | `SPORTS_SCORE_GENERAL`, `GAME_RESULT_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-espn-sports-v1.yaml) | `0xa2b130d477d712b5bb1104e7b5d03a838b4535924a4d08c98d207eddd4928152` |
| `6771` | `skyclaim-evm-gas-tx-v1` | `GAS_PRICE_GENERAL`, `ONCHAIN_TX_LOOKUP_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-evm-gas-tx-v1.yaml) | `0x537da1ed745d9db6b65108b0a8ce39033650a4db9fcaa8251878c49518e44659` |
| `6772` | `skyclaim-faa-metar-v1` | `TRAVEL_DISRUPTION_GENERAL`, `WEATHER_CHECK_TEMPERATURE` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-faa-metar-v1.yaml) | `0x582b1be2cd1e18c7a16c542405f4a9180a6250c9bc830403f12e9357e272e7e9` |
| `6773` | `skyclaim-frankfurter-fx-v1` | `FX_NOW_EUR`, `FX_NOW_CAD`, `FX_NOW_SEK`, `CURRENCY_EXCHANGE_CONVERT` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-frankfurter-fx-v1.yaml) | `0x9e38835863a812b3dfd9c714259e7b882e92f1c501a86527cb4c5a0299f3bcb3` |
| `6774` | `skyclaim-gleif-corp-v1` | `CORPORATE_REGISTRY_LOOKUP_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-gleif-corp-v1.yaml) | `0x6def33d7f7df69c84b45dc55df8ca4b73344e0c70e5abfe4c34587f68963ea7c` |
| `6775` | `skyclaim-onchain-rpc-v1` | `ONCHAIN_METRIC_VERIFY_GENERAL`, `WALLET_BALANCE_CHECK_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-onchain-rpc-v1.yaml) | `0x356f15e6a8312cbbc4b0eda814e3b6fc9f496de57a3641bba37614a77d3befec` |
| `6776` | `skyclaim-scholar-epmc-v1` | `ACADEMIC_SEARCH_GENERAL`, `RESEARCH_SYNTHESIS_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-scholar-epmc-v1.yaml) | `0xd6bd6e12f2996f0bf1dc578f3bb8b3ffb0a756e3bb0b1b589a08e65f398b1c75` |
| `6777` | `skyclaim-tls-cert-v1` | `SSL_VERIFICATION_CERT` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-tls-cert-v1.yaml) | `0x624689ba8ba9d1f4b3d2db6984d3a1b4a0ad04c3ca043936ae094ff6dc7838d3` |
| `6778` | `skyclaim-url-phish-v1` | `URL_SCAN_VERDICT`, `URL_SAFE_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-url-phish-v1.yaml) | `0x187403fb488c1d7668bac701033f7cbf274dd936c3dbe8788d61754a4101f4cc` |
| `6779` | `skyclaim-worldbank-macro-v1` | `MACRO_ECONOMIC_INDICATOR_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-worldbank-macro-v1.yaml) | `0x5bb457221dace5516488482991ae418acc0e52b2ce09888c0fc935852a079d95` |

### Track 3 — Evaluation Pool Material (`3 × $200`)
- Uploaded `432` rows & admitted/eligible **`381` rows** across **31 canonical Intents** (live API `preference_pair`s with `truth` + 9 authoritative public zero-key `truth_source` YAMLs) under wallet `0x5392fa51f3A62A10Eba58f11a477d457fc81575c`.

### Track 2 — Evaluator Adapters (`3 × $250`)
- Prepared turnkey Linux `x86_64` Docker build & serve kit in `part2/adapter-kit/` (`Dockerfile`, `train_and_serve.sh`) + cleaned datasets for **3 unclaimed parent families** (`TRAVEL_DISRUPTION`, `CONTRACT_OBLIGATION_AUDIT`, `ENTITY_EXTRACTION`) + `part2/scripts/register-wasm.ts`.
- Run on any Linux `x86_64` cloud VM/container (local WSL2 virtualization is disabled on this Windows host), expose behind HTTPS, and register via `register-wasm.ts`.

### Hackathon Submission Status (Live Verified)
- **Account:** `0x5392fa51f3A62A10Eba58f11a477d457fc81575c` (`userId: b3e18164-3d7b-4d24-b8c5-5a45ca281091`, SIWE wallet-verified on `anjoman.ai`)
- **Submitted & Saved on Telegraph Backend (`POST /hackathon/signed/submissions/list` -> `47` entries):**
  - **Track 1 (`MINER`):** `16/16` (`6764`–`6779`) — all `HTTP 201` (saved in `part2/evidence/hackathon-submissions.json`; `8` active & MCP-verified, `8` remediated in `main` awaiting Vercel deploy + `updateMiner()`)
  - **Track 3 (`EVAL`):** `31/31` unique representative intent batches covering `381` eligible/admitted rows across `31` canonical Intents — all `HTTP 201` (no hash collisions)
  - **GitHub Mission Issues (`telegraphprotocol/bounties`):** Starred `bounties` + `telegraph-mcp`; `/claim` and `/submit` confirmed by bounty-bot on all `18/18` Mission Issues (`#189`–`#203`, `#266`–`#268`).
  - Duplicate check cleanup: deregistered accidental `6789` (`tx 0xa78055f382b2ba07e4900ce7a2b617659c1495b8333d9b68cbbfd6e526a5edaf`)

### Remaining Manual / Optional Actions (Before `2027-01-01T23:59:00Z`)
1. **Deploy Updated Miners & Call `updateMiner()` (`0.0 USDC` additional bond):**
   ```powershell
   vercel login
   vercel --prod --yes
   npx tsx part2/scripts/register-miners.ts --update
   ```
   Then wait ~10–15 minutes and run `npx tsx part2/scripts/poll-and-test-miners-mcp.ts` to capture MCP receipts for the 8 newly activated miners.
2. **Track 2 (Linux `x86_64` VM) & Track 4 (Smart Contract Audit):** Train/serve/register the 3 Evaluator Adapters in `part2/adapter-kit/` and/or submit a verified PoC advisory from `part2/contracts-audit/`.
3. **View Everything in `anjoman.ai` UI:** Connect MetaMask (`0x5392fa51f3A62A10Eba58f11a477d457fc81575c`) and click **Sign in with wallet** on `https://anjoman.ai` — **My registrations** and **My submissions** display all 16 Miners + 47 Hackathon entries.
