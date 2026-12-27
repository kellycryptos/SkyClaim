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
fi

cd /opt/telegraph
python3 -m venv .venv
.venv/bin/pip install --no-cache-dir -q -r requirements.txt
go build -o adapterbuild ./cmd/adapterbuild
go build -o adapterexec ./cmd/adapterexec
if [ ! -f foundation/foundation.json ]; then
  bash scripts/download-foundation.sh foundation
fi

mkdir -p /opt/telegraph/adapters
curl -fsSL -o /opt/telegraph/adapters/TRAVEL_DISRUPTION.safetensors \
  "https://raw.githubusercontent.com/kellycryptos/SkyClaim/dbe8c3b/part2/adapters-live/TRAVEL_DISRUPTION.safetensors"
curl -fsSL -o /opt/telegraph/adapters/ENTITY_EXTRACTION.safetensors \
  "https://raw.githubusercontent.com/kellycryptos/SkyClaim/dbe8c3b/part2/adapters-live/ENTITY_EXTRACTION.safetensors"
curl -fsSL -o /opt/telegraph/adapters/CONTRACT_OBLIGATION_AUDIT.safetensors \
  "https://raw.githubusercontent.com/kellycryptos/SkyClaim/dbe8c3b/part2/adapters-live/CONTRACT_OBLIGATION_AUDIT.safetensors"
curl -fsSL -o /opt/telegraph/serve_proxy.py \
  "https://raw.githubusercontent.com/kellycryptos/SkyClaim/225cccb/part2/adapter-kit/serve_proxy.py"

# Start proxy detached with LAZY_SWAP=1 (safe ~2.7 GiB RSS inside 8 GiB box)
pkill -f /opt/telegraph/serve_proxy.py || true
pkill -f /opt/telegraph/adapterexec || true

export FOUNDATION_MODEL_PATH=/opt/telegraph/foundation/foundation.json
export FOUNDATION_MODEL_HASH=ec915083f2861de46875bfafee1a9c93070d81d71a91cb22689a4adb4705b726
export FOUNDATION_MODEL_VERSION=minicheck-deberta-v3-large
export FOUNDATION_ENGINE_WASM_PATH=/opt/telegraph/foundation/foundation_engine.wasm
export FOUNDATION_ENGINE_WASM_HASH=7927d9c857e575ac21b3f2a7b6d5b2fa0d1af8f2c8dd68ef75078ff56ef9a5e8
export ADAPTERS_DIR=/opt/telegraph/adapters
export ADAPTEREXEC_BIN=/opt/telegraph/adapterexec
export PORT=8080
export LAZY_SWAP=1

nohup python3 /opt/telegraph/serve_proxy.py </dev/null >/tmp/skyclaim-adapters.log 2>&1 &
sleep 3
curl -fsS http://127.0.0.1:8080/healthz
echo ""
echo "[setup] READY — adapters serving on :8080 (log: /tmp/skyclaim-adapters.log)"
