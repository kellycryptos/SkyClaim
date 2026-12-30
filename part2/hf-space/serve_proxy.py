#!/usr/bin/env python3
"""Multi-adapter reverse-proxy + process supervisor for stable HTTPS hosting (Render / Fly.io / VPS).

Starts ./adapterexec for trained families and routes:
  POST /travel/runnable   -> TRAVEL_DISRUPTION.safetensors
  POST /entity/runnable   -> ENTITY_EXTRACTION.safetensors
  POST /contract/runnable -> CONTRACT_OBLIGATION_AUDIT.safetensors
  POST /weather/runnable  -> WEATHER_FORECAST_VERIFY.safetensors (if present)
  GET  /healthz           -> 200 JSON health summary

Memory note: each MiniCheck adapterexec process uses ~2.6 GB RSS.
- Set LAZY_SWAP=1 (default) on 4 GB instances (Render Pro / Fly 4GB) so one adapterexec
  stays loaded at a time (~2.7 GB RAM) and hot-swaps in ~15s when another route is called.
- Set LAZY_SWAP=0 on 12+ GB instances to keep all adapters warm simultaneously.
- Set ADAPTER_FAMILY=<NAME> to lock the container to a single family.
"""

from __future__ import annotations

import http.server
import json
import os
import signal
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

ROUTES = {
    "/travel": ("TRAVEL_DISRUPTION", "127.0.0.1", 8081),
    "/entity": ("ENTITY_EXTRACTION", "127.0.0.1", 8082),
    "/contract": ("CONTRACT_OBLIGATION_AUDIT", "127.0.0.1", 8083),
    "/weather": ("WEATHER_FORECAST_VERIFY", "127.0.0.1", 8084),
    "/codegen": ("CODE_GENERATION", "127.0.0.1", 8085),
    "/urlscan": ("URL_SCAN", "127.0.0.1", 8086),
    "/vulntriage": ("VULNERABILITY_TRIAGE", "127.0.0.1", 8087),
    "/plagiarism": ("PLAGIARISM_DETECTION", "127.0.0.1", 8088),
}

PROCS: dict[str, subprocess.Popen] = {}
SWAP_LOCK = threading.Lock()
ADAPTERS_DIR = Path(os.environ.get("ADAPTERS_DIR", "/opt/telegraph/adapters"))
ADAPTEREXEC_BIN = os.environ.get("ADAPTEREXEC_BIN", "/opt/telegraph/adapterexec")
LAZY_SWAP = os.environ.get("LAZY_SWAP", "1") != "0"
ONLY_FAMILY = os.environ.get("ADAPTER_FAMILY", "").strip()


def wait_ready(host: str, port: int, timeout_s: float = 45.0) -> None:
    deadline = time.time() + timeout_s
    url = f"http://{host}:{port}/runnable"
    while time.time() < deadline:
        try:
            req = urllib.request.Request(url, data=b"{}", headers={"Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=2):
                return
        except urllib.error.HTTPError:
            return
        except Exception:
            time.sleep(0.5)
    raise RuntimeError(f"adapterexec on {host}:{port} did not become ready within {timeout_s}s")


def stop_proc(family: str) -> None:
    proc = PROCS.pop(family, None)
    if proc and proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()


def ensure_executor_locked(prefix: str) -> tuple[str, int]:
    """Caller MUST hold SWAP_LOCK."""
    family, host, port = ROUTES[prefix]
    pkg = ADAPTERS_DIR / f"{family}.safetensors"
    if not pkg.is_file():
        raise FileNotFoundError(f"{pkg} not found")

    proc = PROCS.get(family)
    if proc and proc.poll() is None:
        return host, port

    if LAZY_SWAP:
        for other in list(PROCS.keys()):
            if other != family:
                print(f"[swap] stopping {other} to free RAM before starting {family}", flush=True)
                stop_proc(other)

    cmd = [ADAPTEREXEC_BIN, "--package", str(pkg), "--listen", f"{host}:{port}"]
    print(f"[boot] {family} on {host}:{port} ({pkg.name})", flush=True)
    PROCS[family] = subprocess.Popen(cmd)
    wait_ready(host, port)
    return host, port


def ensure_executor(prefix: str) -> tuple[str, int]:
    with SWAP_LOCK:
        return ensure_executor_locked(prefix)


def startup_executors() -> None:
    available = [
        p for p, (fam, _, _) in ROUTES.items()
        if (ADAPTERS_DIR / f"{fam}.safetensors").is_file() and (not ONLY_FAMILY or fam == ONLY_FAMILY)
    ]
    if not available:
        print("[warn] no adapter packages found in", ADAPTERS_DIR, file=sys.stderr)
        return
    if LAZY_SWAP:
        # Warm only the first available adapter so container stays under ~2.7 GB RSS
        ensure_executor(available[0])
    else:
        for p in available:
            ensure_executor(p)


class ProxyHandler(http.server.BaseHTTPRequestHandler):
    def _send_json(self, status: int, body: dict) -> None:
        raw = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_HEAD(self) -> None:
        if self.path in ("/", "/healthz", "/health"):
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            return
        self.send_response(404)
        self.end_headers()

    def do_GET(self) -> None:
        if self.path in ("/", "/healthz", "/health"):
            available = [
                p for p, (fam, _, _) in ROUTES.items()
                if (ADAPTERS_DIR / f"{fam}.safetensors").is_file() and (not ONLY_FAMILY or fam == ONLY_FAMILY)
            ]
            self._send_json(200, {
                "ok": True,
                "lazy_swap": LAZY_SWAP,
                "active_families": [k for k, v in PROCS.items() if v.poll() is None],
                "routes": available,
            })
            return
        self._send_json(404, {"error": "not found"})

    def do_POST(self) -> None:
        matched_prefix = None
        subpath = "/runnable"
        for prefix in ROUTES:
            if self.path == prefix or self.path.startswith(prefix + "/"):
                matched_prefix = prefix
                rest = self.path[len(prefix):]
                subpath = rest if rest else "/runnable"
                break
        if matched_prefix is None:
            self._send_json(404, {"error": "unknown adapter route"})
            return
        fam = ROUTES[matched_prefix][0]
        if ONLY_FAMILY and fam != ONLY_FAMILY:
            self._send_json(404, {"error": f"route disabled (ADAPTER_FAMILY={ONLY_FAMILY})"})
            return

        length = int(self.headers.get("Content-Length") or "0")
        body = self.rfile.read(length) if length > 0 else b""
        # Hold SWAP_LOCK for the full boot + proxy cycle under LAZY_SWAP so a concurrent
        # request for another family never kills the active adapterexec mid-inference.
        with SWAP_LOCK:
            try:
                host, port = ensure_executor_locked(matched_prefix)
            except FileNotFoundError as e:
                self._send_json(404, {"error": str(e)})
                return
            except Exception as e:
                self._send_json(503, {"error": f"failed to boot {fam}: {e}"})
                return

            url = f"http://{host}:{port}{subpath}"
            req = urllib.request.Request(
                url,
                data=body,
                headers={"Content-Type": self.headers.get("Content-Type", "application/json")},
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=600) as resp:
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
    port = int(os.environ.get("PORT", "8080"))

    def shutdown(*_args):
        for fam in list(PROCS.keys()):
            stop_proc(fam)
        sys.exit(0)

    signal.signal(signal.SIGTERM, shutdown)
    signal.signal(signal.SIGINT, shutdown)

    # Bind PORT immediately so Cloud Run / Render / Fly startup probes pass in <1s,
    # while warming the first adapter in the background (POST /runnable waits on SWAP_LOCK).
    threading.Thread(target=startup_executors, daemon=True).start()
    server = http.server.ThreadingHTTPServer(("0.0.0.0", port), ProxyHandler)
    print(f"[ready] adapter proxy listening on 0.0.0.0:{port} (lazy_swap={LAZY_SWAP})", flush=True)
    server.serve_forever()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
