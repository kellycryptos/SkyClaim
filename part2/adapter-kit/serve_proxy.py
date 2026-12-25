#!/usr/bin/env python3
"""Multi-adapter reverse-proxy + process supervisor for stable HTTPS hosting (Fly.io / Render / Railway / VPS).

Starts one ./adapterexec process per trained family on loopback ports and routes:
  POST /travel/runnable   -> 127.0.0.1:8081/runnable (TRAVEL_DISRUPTION.safetensors)
  POST /entity/runnable   -> 127.0.0.1:8082/runnable (ENTITY_EXTRACTION.safetensors)
  POST /contract/runnable -> 127.0.0.1:8083/runnable (CONTRACT_OBLIGATION_AUDIT.safetensors)
  GET  /healthz           -> 200 JSON health summary

Bind $PORT (default 8080) on 0.0.0.0 for zero-config PaaS deployment with persistent DNS.
"""

from __future__ import annotations

import http.server
import json
import os
import signal
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROUTES = {
    "/travel": ("TRAVEL_DISRUPTION", "127.0.0.1", 8081),
    "/entity": ("ENTITY_EXTRACTION", "127.0.0.1", 8082),
    "/contract": ("CONTRACT_OBLIGATION_AUDIT", "127.0.0.1", 8083),
}

PROCS: list[subprocess.Popen] = []


def start_executors(adapters_dir: Path, binary: str) -> None:
    for prefix, (family, host, port) in ROUTES.items():
        pkg = adapters_dir / f"{family}.safetensors"
        if not pkg.is_file():
            print(f"[warn] skipping {family}: {pkg} not found", file=sys.stderr)
            continue
        cmd = [binary, "--package", str(pkg), "--listen", f"{host}:{port}"]
        print(f"[boot] {family} on {host}:{port} ({pkg.name})", flush=True)
        PROCS.append(subprocess.Popen(cmd))
    time.sleep(2.0)


class ProxyHandler(http.server.BaseHTTPRequestHandler):
    def _send_json(self, status: int, body: dict) -> None:
        raw = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:
        if self.path in ("/", "/healthz", "/health"):
            self._send_json(200, {"ok": True, "routes": list(ROUTES.keys())})
            return
        self._send_json(404, {"error": "not found"})

    def do_POST(self) -> None:
        target = None
        subpath = "/runnable"
        for prefix, info in ROUTES.items():
            if self.path == prefix or self.path.startswith(prefix + "/"):
                target = info
                rest = self.path[len(prefix):]
                subpath = rest if rest else "/runnable"
                break
        if target is None:
            self._send_json(404, {"error": "unknown adapter route"})
            return

        length = int(self.headers.get("Content-Length") or "0")
        body = self.rfile.read(length) if length > 0 else b""
        _, host, port = target
        url = f"http://{host}:{port}{subpath}"
        req = urllib.request.Request(
            url,
            data=body,
            headers={"Content-Type": self.headers.get("Content-Type", "application/json")},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                resp_bytes = resp.read()
                self.send_response(resp.status)
                self.send_header("Content-Type", resp.headers.get("Content-Type", "application/json"))
                self.send_header("Content-Length", str(len(resp_bytes)))
                self.end_headers()
                self.wfile.write(resp_bytes)
        except urllib.error.HTTPError as e:
            err_bytes = e.read()
            self.send_response(e.code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(err_bytes)))
            self.end_headers()
            self.wfile.write(err_bytes)
        except Exception as e:
            self._send_json(502, {"error": f"upstream adapterexec error: {e}"})

    def log_message(self, format: str, *args) -> None:
        sys.stdout.write("[proxy] " + (format % args) + "\n")
        sys.stdout.flush()


def main() -> int:
    adapters_dir = Path(os.environ.get("ADAPTERS_DIR", "/opt/telegraph/adapters"))
    binary = os.environ.get("ADAPTEREXEC_BIN", "/opt/telegraph/adapterexec")
    port = int(os.environ.get("PORT", "8080"))

    def shutdown(*_args):
        for p in PROCS:
            p.terminate()
        sys.exit(0)

    signal.signal(signal.SIGTERM, shutdown)
    signal.signal(signal.SIGINT, shutdown)

    start_executors(adapters_dir, binary)
    server = http.server.ThreadingHTTPServer(("0.0.0.0", port), ProxyHandler)
    print(f"[ready] adapter proxy listening on 0.0.0.0:{port}", flush=True)
    server.serve_forever()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
