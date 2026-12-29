#!/usr/bin/env bash
set -euo pipefail

# Zero-secret bare-metal bootstrap for InstaBox free sandbox (4 vCPU / 8 GiB RAM / 20 GiB SSD)
# Serves all 3 registered Telegraph Season II Part 2 LoRA adapters on :8080 with LAZY_SWAP=1.

export DEBIAN_FRONTEND=noninteractive
sudo apt-get update -qq
sudo apt-get install -y -qq python3 python3-venv python3-pip git build-essential curl ca-certificates tar

# Install Go 1.25 if missing or older
if ! command -v go >/dev/null 2>&1 || ! go version | grep -qE "go1\.2[5-9]"; then
  echo "[setup] Installing Go 1.25.0..."
  curl -fsSL https://go.dev/dl/go1.25.0.linux-amd64.tar.gz -o /tmp/go.tgz
  sudo rm -rf /usr/local/go
  sudo tar -C /usr/local -xzf /tmp/go.tgz
  rm -f /tmp/go.tgz
fi
export PATH="/usr/local/go/bin:${PATH}"
go version

# Prepare /opt/telegraph owned by current user
sudo mkdir -p /opt/telegraph
sudo chown -R "$(id -u):$(id -g)" /opt/telegraph

if [ ! -d /opt/telegraph/.git ]; then
  git clone --depth 1 https://github.com/telegraphprotocol/telegraph-wasm-baseline.git /opt/telegraph
else
  git -C /opt/telegraph pull --ff-only origin main
fi

cd /opt/telegraph
python3 -m venv .venv
.venv/bin/pip install --no-cache-dir -q -r requirements.txt
go build -o adapterbuild ./cmd/adapterbuild
go build -o adapterexec ./cmd/adapterexec
if [ ! -f foundation/foundation.json ]; then
  bash scripts/download-foundation.sh foundation
fi
# Upgrade foundation_engine.wasm to ABI 4 / memory64 (required by live devnode since 2026-12-28)
ABI4_HASH="95436331aebd81ba5db9c21aa77fdf338cafbe270d574dd1299ab98a82f369bf"
ABI4_URL="https://github.com/telegraphprotocol/telegraph-foundation/releases/download/minicheck-deberta-v3-large-512-with-ref-v1-abi4/foundation_engine.wasm"
if [ "$(sha256sum foundation/foundation_engine.wasm 2>/dev/null | cut -d' ' -f1)" != "${ABI4_HASH}" ]; then
  echo "[setup] Downloading ABI 4 foundation_engine.wasm (${ABI4_HASH})..."
  curl -fsSL -o foundation/foundation_engine.wasm "${ABI4_URL}"
  echo "${ABI4_HASH}  foundation/foundation_engine.wasm" | sha256sum -c -
fi

mkdir -p /opt/telegraph/adapters
# Fetch any locally uploaded or repo-tracked winning adapters into /opt/telegraph/adapters
BRANCH_RAW="${ADAPTERS_RAW_BASE:-https://raw.githubusercontent.com/kellycryptos/SkyClaim/main/part2/adapters-live}"
for fam in CODE_GENERATION URL_SCAN VULNERABILITY_TRIAGE PLAGIARISM_DETECTION TRAVEL_DISRUPTION ENTITY_EXTRACTION CONTRACT_OBLIGATION_AUDIT; do
  if curl -fsSL -o "/opt/telegraph/adapters/${fam}.safetensors.tmp" "${BRANCH_RAW}/${fam}.safetensors"; then
    mv "/opt/telegraph/adapters/${fam}.safetensors.tmp" "/opt/telegraph/adapters/${fam}.safetensors"
    echo "[setup] loaded ${fam}.safetensors"
  else
    rm -f "/opt/telegraph/adapters/${fam}.safetensors.tmp"
  fi
done
curl -fsSL -o /opt/telegraph/serve_proxy.py \
  "https://raw.githubusercontent.com/kellycryptos/SkyClaim/main/part2/adapter-kit/serve_proxy.py"

# Start proxy detached with LAZY_SWAP=1 (safe ~2.7 GiB RSS inside 8 GiB box)
pkill -f /opt/telegraph/serve_proxy.py || true
pkill -f /opt/telegraph/adapterexec || true

export FOUNDATION_MODEL_PATH=/opt/telegraph/foundation/foundation.json
export FOUNDATION_MODEL_HASH=ec915083f2861de46875bfafee1a9c93070d81d71a91cb22689a4adb4705b726
export FOUNDATION_MODEL_VERSION=minicheck-deberta-v3-large
export FOUNDATION_ENGINE_WASM_PATH=/opt/telegraph/foundation/foundation_engine.wasm
export FOUNDATION_ENGINE_WASM_HASH="${ABI4_HASH}"
export ADAPTERS_DIR=/opt/telegraph/adapters
export ADAPTEREXEC_BIN=/opt/telegraph/adapterexec
export PORT=8080
export LAZY_SWAP=1

nohup python3 /opt/telegraph/serve_proxy.py </dev/null >/tmp/skyclaim-adapters.log 2>&1 &
sleep 3
curl -fsS http://127.0.0.1:8080/healthz
echo ""
echo "[setup] READY — adapters serving on :8080 (log: /tmp/skyclaim-adapters.log)"
