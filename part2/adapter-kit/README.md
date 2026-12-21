# Track 2 — Evaluator Adapter Build, Serve & Register Kit

Because `telegraph-wasm-baseline`'s pinned runtime (`./adapterbuild`, `./adapterexec` with CGO + Wasmtime v51) requires Linux `x86_64`, and nested virtualization (WSL2) is disabled on this local Windows host (`HCS_E_HYPERV_NOT_INSTALLED`), this kit packages everything needed to train, export, score-verify, serve, and register **3 Evaluator Adapters on parent families that currently have no active champion**:

1. `TRAVEL_DISRUPTION` (`part2/adapter-kit/data/TRAVEL_DISRUPTION.jsonl`)
2. `CONTRACT_OBLIGATION_AUDIT` (`part2/adapter-kit/data/CONTRACT_OBLIGATION_AUDIT.jsonl`)
3. `ENTITY_EXTRACTION` (`part2/adapter-kit/data/ENTITY_EXTRACTION.jsonl`)

## Run on any Linux x86_64 VPS / Render / Fly.io / GitHub Codespace / Colab

```bash
cd part2/adapter-kit
docker build -t skyclaim-adapter .
docker run -d -p 8080:8080 -v "$PWD/runs:/opt/telegraph/runs" skyclaim-adapter /opt/telegraph/train_and_serve.sh TRAVEL_DISRUPTION data/TRAVEL_DISRUPTION.jsonl
```

1. Expose port `8080` behind HTTPS (e.g. Caddy, Cloudflare Tunnel, Render, Fly.io).
2. Host `runs/<FAMILY>/<FAMILY>.safetensors` at a public HTTPS or IPFS URL.
3. Register on Ethereum Sepolia:

```bash
npx tsx part2/scripts/register-wasm.ts \
  --intent=TRAVEL_DISRUPTION \
  --package-file=part2/adapter-kit/runs/TRAVEL_DISRUPTION/TRAVEL_DISRUPTION.safetensors \
  --wasm-url=https://.../TRAVEL_DISRUPTION.safetensors \
  --runnable-url=https://.../runnable
```
