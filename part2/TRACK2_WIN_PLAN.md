# Track 2 Winning Plan (ABI 4 · `2026-12-29` → `2027-01-01`)

## Why `#2181`–`#2183` Lost (Verified on Devnode)

1. **Engine upgrade mismatch:** On `2026-12-28`, Telegraph moved to **ABI 4 / memory64** (`foundation_engine.wasm` SHA-256 `95436331aebd81ba5db9c21aa77fdf338cafbe270d574dd1299ab98a82f369bf`). Our InstaBox proxy was still pinned to the old engine (`7927d9c8...`), causing `#2182` (`ENTITY_EXTRACTION`) to miss `1e-4` tolerance by `5.38e-6`.
2. **Unbeatable incumbents on those 3 families:**
   - `TRAVEL_DISRUPTION` (`#1729`): `28/29` (`96.6%`) — needed `29/29`
   - `ENTITY_EXTRACTION` (`#2193`): `26/28` (`92.9%`) — needed `28/28`
   - `CONTRACT_OBLIGATION_AUDIT` (`#1798`): `27/30` (`90.0%`) — needed `29/30`

## Live-Verified Most Beatable Targets (`2026-12-29`)

| Priority | Family | Export Class | Current Champion | Latest Defense Score | Win Target | Dataset (`train / heldout`) |
|---:|---|---|---|---|---|---|
| 1 | **`CODE_GENERATION`** | `judgment` | `#1552` | **19/30 (`63.3%`)** | **`21/30`** | `160 / 40` (PASS) |
| 2 | **`URL_SCAN`** | `hybrid` | `#2122` | **18/27 (`66.7%`)** | **`20/27`** | `160 / 40` (PASS) |
| 3 | **`VULNERABILITY_TRIAGE`** | `judgment` | `#1439` | **24/30 (`80.0%`)** *(foundation `40.7%`)* | **`26/30`** | `160 / 40` (PASS) |
| Bonus | **`PLAGIARISM_DETECTION`** | `judgment` | `#2169` | **20/28 (`71.4%`)** | **`22/28`** | `120 / 32` (PASS) |

All 4 datasets pass every upstream `train_adapter.py` quality gate (`unique_rejected >= 0.98`, `length_shortcut <= 0.52`, `surface_probe <= 0.50`, `leak = 0.000`).

> **Note:** Do **not** register on `WEATHER_FORECAST_VERIFY` — devnode rejects it because its parent family is `WEATHER_FORECAST` (`#2059` at `0.931`).

## 3-Step Execution (Do Today — Evaluation Takes ~36–48h)

### Step 1 — Train & ABI-4 Verify on Free Google Colab T4 GPU (~15 min)
1. **1-click launch:** [Open `retrain_adapters_colab.ipynb` in Google Colab](https://colab.research.google.com/github/kellycryptos/SkyClaim/blob/main/part2/adapter-kit/retrain_adapters_colab.ipynb) (**Runtime → T4 GPU → Run all**).
2. Download `skyclaim_winning_adapters_abi4.zip`.
3. Copy the `.safetensors` files into `part2/adapters-live/`, commit, and push to `main`.

### Step 2 — Upgrade InstaBox Proxy to ABI 4 & Load New Weights
Run on your InstaBox shell:
```bash
bash <(curl -fsSL https://raw.githubusercontent.com/kellycryptos/SkyClaim/main/part2/adapter-kit/setup_instabox.sh)
```
Verify:
```bash
curl -fsS https://8080-agrlm2lwzgbjvr4obpcc6gidkq.instabox.tech/healthz
```
Expected routes include `/codegen`, `/urlscan`, `/vulntriage`, `/plagiarism`.

### Step 3 — Register on Sepolia (Use Exact `keccak256` from `manifest.json`)
```bash
npx tsx part2/scripts/register-wasm.ts \
  --intent=CODE_GENERATION \
  --package-file=part2/adapters-live/CODE_GENERATION.safetensors \
  --wasm-url=https://raw.githubusercontent.com/kellycryptos/SkyClaim/main/part2/adapters-live/CODE_GENERATION.safetensors \
  --runnable-url=https://8080-agrlm2lwzgbjvr4obpcc6gidkq.instabox.tech/codegen/runnable

npx tsx part2/scripts/register-wasm.ts \
  --intent=URL_SCAN \
  --package-file=part2/adapters-live/URL_SCAN.safetensors \
  --wasm-url=https://raw.githubusercontent.com/kellycryptos/SkyClaim/main/part2/adapters-live/URL_SCAN.safetensors \
  --runnable-url=https://8080-agrlm2lwzgbjvr4obpcc6gidkq.instabox.tech/urlscan/runnable

npx tsx part2/scripts/register-wasm.ts \
  --intent=VULNERABILITY_TRIAGE \
  --package-file=part2/adapters-live/VULNERABILITY_TRIAGE.safetensors \
  --wasm-url=https://raw.githubusercontent.com/kellycryptos/SkyClaim/main/part2/adapters-live/VULNERABILITY_TRIAGE.safetensors \
  --runnable-url=https://8080-agrlm2lwzgbjvr4obpcc6gidkq.instabox.tech/vulntriage/runnable
```
*(Optional bonus: repeat with `PLAGIARISM_DETECTION` and `/plagiarism/runnable`.)*
Then save the new `registrationId`s to Anjoman **My submissions** (and withdraw rejected `#2181`–`#2183` if you want a clean dashboard).
