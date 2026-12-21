#!/usr/bin/env bash
set -euo pipefail

# Train, export, score-check (twice, bit-exact), and serve an Evaluator Adapter
# Usage: ./train_and_build.sh <INTENT_FAMILY> <DATA_FILE>
# Example families with no active champion: TRAVEL_DISRUPTION, CONTRACT_OBLIGATION_AUDIT, ENTITY_EXTRACTION

FAMILY="${1:-TRAVEL_DISRUPTION}"
DATA="${2:-data/TRAVEL_DISRUPTION.jsonl}"
OUT_DIR="runs/${FAMILY}"
PKG="${OUT_DIR}/${FAMILY}.safetensors"

source .venv/bin/activate
mkdir -p "${OUT_DIR}"

echo "[1/4] Checking dataset quality gate for ${FAMILY}..."
python -m float_runtime.train_adapter --intent "${FAMILY}" --data "${DATA}" --check-data

echo "[2/4] Training MiniCheck-DeBERTa-v3-Large LoRA adapter..."
python -m float_runtime.train_adapter --intent "${FAMILY}" --data "${DATA}" --out "${OUT_DIR}"

echo "[3/4] Exporting lora-v2 package..."
python tools/minicheck/export_adapter.py \
  --peft "${OUT_DIR}/adapter" \
  --manifest foundation/foundation.json \
  --class judgment \
  --intent "${FAMILY}" \
  --max-tokens 512 \
  --out "${PKG}"

echo "[4/4] Validating and smoke-scoring twice against pinned WASM engine..."
./adapterbuild lora \
  --intent "${FAMILY}" \
  --package "${PKG}" \
  --foundation foundation/foundation.json \
  --score \
  --engine foundation/foundation_engine.wasm \
  --engine-hash 7927d9c857e575ac21b3f2a7b6d5b2fa0d1af8f2c8dd68ef75078ff56ef9a5e8 | tee "${OUT_DIR}/manifest.json"

echo "Starting ./adapterexec on 0.0.0.0:8080 (put behind public HTTPS reverse proxy)..."
exec ./adapterexec --package "${PKG}" --listen 0.0.0.0:8080
