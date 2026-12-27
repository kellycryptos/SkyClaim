---
title: SkyClaim Evaluator Adapters
emoji: 🛡️
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
license: mit
---

# SkyClaim · Telegraph Season II Part 2 Evaluator Adapters

Deterministic MiniCheck-DeBERTa-v3-Large LoRA (`lora-v2`, rank=8, alpha=16) evaluator adapters served via compiled Go `adapterexec` for Telegraph Protocol:

- `GET  /healthz` — health & active adapter families
- `POST /travel/runnable` — `TRAVEL_DISRUPTION` (Sepolia adapter `#2128`)
- `POST /entity/runnable` — `ENTITY_EXTRACTION` (Sepolia adapter `#2129`)
- `POST /contract/runnable` — `CONTRACT_OBLIGATION_AUDIT` (Sepolia adapter `#2130`)

Runs on free Hugging Face Spaces CPU Basic (**16 GB RAM / 2 vCPU**) with `LAZY_SWAP=0` so all 3 adapters remain warm simultaneously.

Source & verification: https://github.com/kellycryptos/SkyClaim
