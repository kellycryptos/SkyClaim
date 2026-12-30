# Track 2 — Evaluator Adapter Build, Held-Out Benchmark & Stable Hosting Kit

Packages training data, held-out unseen evaluation splits, baseline benchmarking, and persistent multi-adapter hosting for Telegraph Season II Part 2.

- **Live ABI 4 Winning Set (`#2471`–`#2474`, served via [`multiexec`](multiexec/main.go) on one shared Foundation, `lanes=4`, `lazy_swap=false`):** `CODE_GENERATION` (`/codegen/runnable`), `URL_SCAN` (`/urlscan/runnable`), `VULNERABILITY_TRIAGE` (`/vulntriage/runnable`), `PLAGIARISM_DETECTION` (`/plagiarism/runnable`).
- **Legacy v1 kit (superseded):** `TRAVEL_DISRUPTION`, `ENTITY_EXTRACTION`, `CONTRACT_OBLIGATION_AUDIT` via `serve_proxy.py` (`Dockerfile.serve`).

## 1. Datasets & Held-Out Splits (Gate-Verified)

Generate non-leaky training (`120` pairs) and unseen held-out evaluation (`32` pairs) datasets:

```bash
npx tsx part2/scripts/build-adapter-data-v3.ts
python part2/wasm-baseline/float_runtime/train_adapter.py \
  --intent TRAVEL_DISRUPTION \
  --data part2/adapter-kit/data/TRAVEL_DISRUPTION.jsonl \
  --val-data part2/adapter-kit/data/heldout/TRAVEL_DISRUPTION.jsonl \
  --check-data
```

## 2. Held-Out Baseline Comparison

Compare the trained adapter against length, lexical reference-overlap, and the unadapted MiniCheck foundation baseline on `part2/adapter-kit/data/heldout/*.jsonl`:

```bash
python part2/scripts/benchmark-adapter-baseline.py \
  --tokenizer part2/wasm-baseline/foundation/tokenizer.json \
  --foundation-url https://<your-host>/foundation/runnable \
  --travel-url https://<your-host>/travel/runnable \
  --entity-url https://<your-host>/entity/runnable \
  --contract-url https://<your-host>/contract/runnable
```

Results are written to `part2/evidence/adapter-baseline-benchmark.json`. Running without `--*-url` evaluates heuristic baselines locally with zero dependencies.

## 3. Stable Persistent HTTPS Hosting (Replaces Ephemeral Tunnel)

`Dockerfile.serve` + `serve_proxy.py` runs all three `adapterexec` processes (`TRAVEL_DISRUPTION`, `ENTITY_EXTRACTION`, `CONTRACT_OBLIGATION_AUDIT`) behind a single HTTP health-checked reverse proxy on `$PORT` (`8080`):

- **Fly.io** (`part2/adapter-kit/fly.toml`): `fly deploy -c part2/adapter-kit/fly.toml` -> `https://skyclaim-adapters.fly.dev/{travel,entity,contract}/runnable`
- **Render** (`part2/adapter-kit/render.yaml`): Deploy Web Service from `part2/adapter-kit/render.yaml` -> `https://skyclaim-adapters.onrender.com/{travel,entity,contract}/runnable`
- **Local Docker**:
  ```bash
  docker build -f part2/adapter-kit/Dockerfile.serve -t skyclaim-adapters-serve part2
  docker run -d -p 8080:8080 skyclaim-adapters-serve
  ```

## 4. Register on Ethereum Sepolia

```bash
npx tsx part2/scripts/register-wasm.ts \
  --intent=TRAVEL_DISRUPTION \
  --package-file=part2/adapters/TRAVEL_DISRUPTION.safetensors \
  --wasm-url=https://raw.githubusercontent.com/kellycryptos/SkyClaim/main/part2/adapters/TRAVEL_DISRUPTION.safetensors \
  --runnable-url=https://<stable-https-host>/travel/runnable
```
