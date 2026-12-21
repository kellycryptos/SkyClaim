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
 && bash scripts/download-foundation.sh foundation --training-base

ENV FOUNDATION_MODEL_PATH=/opt/telegraph/foundation/foundation.json
ENV FOUNDATION_MODEL_HASH=ec915083f2861de46875bfafee1a9c93070d81d71a91cb22689a4adb4705b726
ENV FOUNDATION_MODEL_VERSION=minicheck-deberta-v3-large
ENV FOUNDATION_ENGINE_WASM_PATH=/opt/telegraph/foundation/foundation_engine.wasm
ENV FOUNDATION_ENGINE_WASM_HASH=7927d9c857e575ac21b3f2a7b6d5b2fa0d1af8f2c8dd68ef75078ff56ef9a5e8

COPY data /opt/telegraph/data
COPY train_and_build.sh /opt/telegraph/train_and_build.sh
RUN chmod +x /opt/telegraph/train_and_build.sh

EXPOSE 8080
CMD ["/opt/telegraph/train_and_build.sh"]
