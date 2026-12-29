FROM golang:1.25-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-venv python3-pip git build-essential curl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/telegraph
RUN git clone https://github.com/telegraphprotocol/telegraph-wasm-baseline.git . \
 && python3 -m venv .venv \
 && .venv/bin/pip install --no-cache-dir -r requirements.txt \
 && go build -o adapterbuild ./cmd/adapterbuild \
 && go build -o adapterexec ./cmd/adapterexec \
 && bash scripts/download-foundation.sh foundation \
 && curl -fsSL -o foundation/foundation_engine.wasm "https://github.com/telegraphprotocol/telegraph-foundation/releases/download/minicheck-deberta-v3-large-512-with-ref-v1-abi4/foundation_engine.wasm" \
 && echo "95436331aebd81ba5db9c21aa77fdf338cafbe270d574dd1299ab98a82f369bf  foundation/foundation_engine.wasm" | sha256sum -c -

ENV FOUNDATION_MODEL_PATH=/opt/telegraph/foundation/foundation.json
ENV FOUNDATION_MODEL_HASH=ec915083f2861de46875bfafee1a9c93070d81d71a91cb22689a4adb4705b726
ENV FOUNDATION_MODEL_VERSION=minicheck-deberta-v3-large
ENV FOUNDATION_ENGINE_WASM_PATH=/opt/telegraph/foundation/foundation_engine.wasm
ENV FOUNDATION_ENGINE_WASM_HASH=95436331aebd81ba5db9c21aa77fdf338cafbe270d574dd1299ab98a82f369bf
ENV ADAPTERS_DIR=/opt/telegraph/adapters
ENV ADAPTEREXEC_BIN=/opt/telegraph/adapterexec
ENV PORT=8080

COPY adapters-live /opt/telegraph/adapters
COPY adapter-kit/serve_proxy.py /opt/telegraph/serve_proxy.py

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8080/healthz || exit 1

CMD ["python3", "/opt/telegraph/serve_proxy.py"]
