# SkyClaim · 90-Second Telegraph Season II Part 2 Demo Script

> Optional for Part 2 judging — concise walkthrough showing every live surface in <90 seconds.

## 0:00 – 0:15 · Hook & Live Health Summary
Open https://skyclaimpro.vercel.app/api/health in the browser.
- **Say:** *"SkyClaim delivers across all three Telegraph Season II Part 2 tracks under wallet `0x5392fa...575c`: 16 registered miners (`15` active, `#6770` queued with fixes shipped), `561` qualifying eval rows (`556` eligible + `5` admitted) out of `974` uploaded across `34` intents (27 Dec 2026), `3` live MiniCheck LoRA adapters (`#2181`–`#2183`), and `53` SIWE-signed Anjoman submissions."*

## 0:15 – 0:40 · Track 1 — Live Miner APIs (`#6764`–`#6779`)
Run in terminal (zero API keys):
```bash
curl -s "https://skyclaimpro.vercel.app/api/miner/crypto-price?asset=BTC" | head -c 260
curl -s "https://skyclaimpro.vercel.app/api/miner/cve?cve_id=CVE-2024-3094" | head -c 260
curl -s "https://skyclaimpro.vercel.app/api/miner/sports?question=What+was+the+score+of+the+last+Lakers+game" | head -c 260
```
- **Say:** *"Every miner is deterministic, zero-config, and backed by live public sources — DeFiLlama, NIST NVD 2.0, and ESPN scoreboards (including the fixed `question=` parser and null scores on scheduled fixtures)."*

## 0:40 – 1:05 · Track 3 — Hardened Eval Pool (`34` Intents)
Run in terminal:
```bash
curl -s "https://devnode.telegraphprotocol.com/api/evalpool/status?intent_id=REGULATORY_FILING_MONITOR_GENERAL" | head -c 220
curl -s "https://devnode.telegraphprotocol.com/api/evalpool/status?intent_id=THREAT_INTELLIGENCE_INDICATOR" | head -c 220
curl -s "https://devnode.telegraphprotocol.com/api/evalpool/status?intent_id=CROSS_CHAIN_STATE_VERIFY_GENERAL" | head -c 220
```
- **Say:** *"Instead of generic LLM text, our hardened zero-key sets use immutable RPC state roots (1-nibble flips), SEC EDGAR filings (`filingDate` vs `reportDate` swaps), and Feodo Tracker / Spamhaus DROP indicators — opening the first admitted rows on three previously zero-admitted intents with zero `material_check` rejections."*

## 1:05 – 1:25 · Track 2 — Live Evaluator Adapters (`#2181`–`#2183`)
Run in terminal:
```bash
curl -s "https://8080-agrlm2lwzgbjvr4obpcc6gidkq.instabox.tech/healthz"
curl -s "https://devnode.telegraphprotocol.com/api/wasm/2181" | head -c 220
```
- **Say:** *"All three registered LoRA adapters (`#2181`–`#2183`) serve live over HTTPS via `adapterexec`, managed by `systemd`, monitored `200 OK` on `HEAD /healthz` by UptimeRobot, with bit-exact `x-` tagged `.safetensors` weights pinned on GitHub."*

## 1:25 – 1:30 · Close
Flash https://github.com/kellycryptos/SkyClaim/blob/main/part2/SUBMISSION_GUIDE.md.
- **Say:** *"Full clickable Sepolia Etherscan proofs, devnode links, and zero-config reproduction commands are in `SUBMISSION_GUIDE.md`."*
