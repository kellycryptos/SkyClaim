# Telegraph Season II · Part 2 — Master Execution & Submission Guide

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
| `6770` | `skyclaim-espn-sports-v1` | `SPORTS_SCORE_GENERAL`, `GAME_RESULT_GENERAL` | [yaml](https://skyclaimpro.vercel.app/miners/skyclaim-espn-sports-v1.yaml) | `0x4711560ee99ffc383d683e2ebc47a9b9377f4bcbb82a79b70590066dbab4cc3c` |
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
- Uploaded `432` rows & admitted/eligible **`381` rows** across **31 canonical Intents** (live API `preference_pair`s with `truth` + 9 authoritative public zero-key `truth_source` YAMLs) under wallet `0x5392fa51f3A62A10Eba58f11a477d457fc81575c`.

### Track 2 — Evaluator Adapters (`3 × $250`)
- Trained & exported 3 MiniCheck-DeBERTa-v3-Large LoRA (`lora-v2`, rank=8, alpha=16, max_tokens=512) evaluator adapters on Linux `x86_64` (`skyclaim-eval-vm`) using `float_runtime.train_adapter` + `tools/minicheck/export_adapter.py`, verified bit-exact scoring with compiled Go `adapterexec` (+ Stage-1 `adapterbuild lora` pass on `CONTRACT_OBLIGATION_AUDIT`). *(Note: `part2/adapters/` in git retains local `lora-v2` builds including `ENTITY_EXTRACTION`, while Release `s2p2-adapters-v1` holds the exact 3 `.safetensors` binaries matching the Sepolia `wasmHash` values below.)*
- Permanently hosted `.safetensors` packages in GitHub Release [`s2p2-adapters-v1`](https://github.com/kellycryptos/SkyClaim/releases/tag/s2p2-adapters-v1) and registered on Ethereum Sepolia via `part2/scripts/register-wasm.ts` (`part2/evidence/registered-wasm.json`):
  - `2125` `CONTRACT_OBLIGATION_AUDIT` (`100.0%` val accuracy, `val_loss=4e-06`) — `tx 0x83a01d611a01c1b89049c0c33d119796915e802b7c6974d0e947bfdcb6884265`
  - `2126` `TRAVEL_DISRUPTION` (`88.89%` val accuracy, baseline `55.56%`) — `tx 0x66e3ce0e4e592e1078918a3bf4a81b1627e0205b80fd867167ec4a05e6d0627f`
  - `2127` `WEATHER_FORECAST` (`66.67%` val accuracy, baseline `55.56%`) — `tx 0x1357a2da768a9e6b47702bd0966b6a3d9556c9b6fd39a1b84efb750ba54591e9`
- **Live Runnable Status:** Registered `runnableUrl`s point to the ephemeral `trycloudflare.com` tunnel from `skyclaim-eval-vm` (currently offline `HTTP 530`); `devnode` status is `pending` (`awaiting_compatible_material: awaiting_seed_epoch`). Reproducible anytime on Linux `x86_64` via `part2/adapter-kit/`.

### Hackathon Submission Status (Live Verified)
- **Account:** `0x5392fa51f3A62A10Eba58f11a477d457fc81575c` (`userId: b3e18164-3d7b-4d24-b8c5-5a45ca281091`, SIWE wallet-verified on `anjoman.ai`)
- **Submitted & Saved on Telegraph Backend (`POST /hackathon/signed/submissions/list` -> `50` entries):**
  - **Track 1 (`MINER`):** `16/16` (`6764`–`6779`) — all `HTTP 201` (saved in `part2/evidence/hackathon-submissions.json`; `11` active & routable [`6765`–`6769`, `6772`–`6774`, `6776`–`6778`], `4` pending [`6764`, `6771`, `6775`, `6779`], `1` rejected [`6770` — local `sports` route/YAML fix ready, awaiting Vercel redeploy + `updateMiner()`])
  - **Track 2 (`WASM`):** `3/3` (`2125`, `2126`, `2127`) — all `HTTP 201` (`CONTRACT_OBLIGATION_AUDIT`, `TRAVEL_DISRUPTION`, `WEATHER_FORECAST`; `devnode` `pending`, `trycloudflare` tunnel offline `HTTP 530`)
  - **Track 3 (`EVAL`):** `31/31` unique representative intent batches covering `381` eligible rows (`364` attested, `17` unverified; `432` uploaded) across `31` canonical Intents — all `HTTP 201` (no hash collisions)
  - **GitHub Mission Issues (`telegraphprotocol/bounties`):** Starred `bounties` + `telegraph-mcp`; `/claim` and `/submit` confirmed by bounty-bot on all `18/18` Mission Issues (`#189`–`#203`, `#266`–`#268`).
  - Duplicate check cleanup: deregistered accidental `6789` (`tx 0xa78055f382b2ba07e4900ce7a2b617659c1495b8333d9b68cbbfd6e526a5edaf`)

### Remaining Manual / Optional Actions (Before `2027-01-01T23:59:00Z`)
1. **Deploy Updated `6770` (`skyclaim-espn-sports-v1`) & Re-Poll:** After pushing/deploying updated `app/api/miner/sports/route.ts` and `public/miners/skyclaim-espn-sports-v1.yaml` to Vercel, run `npx tsx part2/scripts/register-miners.ts --update --slug=skyclaim-espn-sports-v1` and re-run `npx tsx part2/scripts/poll-and-test-miners-mcp.ts` once remaining queued miners (`6764`, `6771`, `6775`, `6779`) clear validation.
2. **Track 2 Persistent Host (Optional):** If keeping Track 2 live for evaluation, run `part2/adapter-kit/` on a persistent Linux `x86_64` host and update `runnableUrl`s if the tunnel domain changes.
3. **Track 4 (Optional Smart Contract Security):** Submit a verified PoC advisory from `part2/contracts-audit/` if targeting Track 4 (`$150`).
4. **View Everything in `anjoman.ai` UI:** Connect MetaMask (`0x5392fa51f3A62A10Eba58f11a477d457fc81575c`) and click **Sign in with wallet** on `https://anjoman.ai` — **My registrations** and **My submissions** display all `16` Miners, `3` WASM Adapters, and `50` Hackathon entries.
