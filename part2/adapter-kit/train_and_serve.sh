#!/usr/bin/env bash
set -euo pipefail

# Train, evaluate on held-out split + baselines, export, score-check (twice, bit-exact), and serve an Evaluator Adapter
# Usage: ./train_and_serve.sh <INTENT_FAMILY> [DATA_FILE] [HELDOUT_FILE]

FAMILY="${1:-TRAVEL_DISRUPTION}"
DATA="${2:-data/${FAMILY}.jsonl}"
HELDOUT="${3:-data/heldout/${FAMILY}.jsonl}"
OUT_DIR="runs/${FAMILY}"
PKG="${OUT_DIR}/${FAMILY}.safetensors"

source .venv/bin/activate
mkdir -p "${OUT_DIR}"

echo "[1/4] Checking dataset quality gate for ${FAMILY}..."
if [ -f "${HELDOUT}" ]; then
  python -m float_runtime.train_adapter --intent "${FAMILY}" --data "${DATA}" --val-data "${HELDOUT}" --check-data
else
  python -m float_runtime.train_adapter --intent "${FAMILY}" --data "${DATA}" --check-data
fi

echo "[2/4] Training MiniCheck-DeBERTa-v3-Large LoRA adapter..."
if [ -f "${HELDOUT}" ]; then
  python -m float_runtime.train_adapter --intent "${FAMILY}" --data "${DATA}" --val-data "${HELDOUT}" --out "${OUT_DIR}"
else
  python -m float_runtime.train_adapter --intent "${FAMILY}" --data "${DATA}" --out "${OUT_DIR}"
fi

echo "[3/4] Exporting lora-v2 package..."
python tools/minicheck/export_adapter.py \
  --peft "${OUT_DIR}/adapter" \
  --manifest foundation/foundation.json \
  --class judgment \
  --intent "${FAMILY}" \
  --max-tokens 512 \
  --out "${PKG}"

echo "[4/4] Validating and smoke-scoring twice against pinned ABI 4 WASM engine..."
./adapterbuild lora \
  --intent "${FAMILY}" \
  --package "${PKG}" \
  --foundation foundation/foundation.json \
  --score \
  --engine foundation/foundation_engine.wasm \
  --engine-hash 95436331aebd81ba5db9c21aa77fdf338cafbe270d574dd1299ab98a82f369bf | tee "${OUT_DIR}/manifest.json"

echo "Starting ./adapterexec on 0.0.0.0:8080 (deploy via Dockerfile.serve on Fly.io / Render for persistent HTTPS)..."
exec ./adapterexec --package "${PKG}" --listen 0.0.0.0:8080
