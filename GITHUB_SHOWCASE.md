# ✈️ SkyClaim · Autonomous Flight Disruption Evidence Tool
### Telegraph Hackathon Season II · Track 03: Apps & Agents · Mission 15: Consumer Automation

> **Submission Summary:** SkyClaim checks the airline's most common excuse at the exact moment of delay. When a transatlantic flight is delayed 3+ hours on arrival, SkyClaim verifies departure and arrival corridor meteorology via Telegraph Protocol, validates operating carrier metal under EU261/UK261 rules (CJEU Case C-502/18), and generates instant statutory claim dossiers with cryptographic settlement receipts. Tested on Base Sepolia.

- **Repository:** https://github.com/kellycryptos/SkyClaim
- **Live Hosted Web Terminal:** http://localhost:3000 (or deployed endpoint)
- **Telegram Bot:** `@SkyClaimprobot` (or run local simulator `npm run bot:sim`)
- **Competition Track:** Track 03: Apps & Agents
- **Target Commercial Mission:** Mission 15: Consumer Automation
- **Settlement Layer:** Base Sepolia (Chain ID: 84532) · Circle USDC x402 Micropayments ($0.01 USDC/call)

---

## ⚡ The 90-Second Evaluator Quickstart (Zero-Config)

SkyClaim boots cleanly in a sterile container with **no `.env` file present**:

```bash
# 1. Clone & install
git clone https://github.com/kellycryptos/SkyClaim.git
cd SkyClaim
npm install

# 2. Run deterministic test suite (23/23 passing, 0 gas needed)
npm test

# 3. Verify real on-chain x402 micropayment on Base Sepolia
npm run purchase:live

# 4. Run interactive Telegram bot terminal simulator
npm run bot:sim

# 5. Boot Web UI on port 3000
npm run build && npm start
```

---

## 🎯 3 Deterministic Reviewer Acceptance Cases

Every scenario is reproducible in 1 click on the Web UI or via `npm run bot:sim`:

| Scenario | Route & Operating Metal | Delay | Weather Telemetry | Verdict & Legal Basis | Statutory Compensation | Cost |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: |
| **Case 1: Clean Delay** (`BA178`) | JFK → LHR · **British Airways** (UK carrier) | 3h 42m | Clear corridors at JFK & LHR (`FIXTURE`) | **`ELIGIBLE_FOR_CLAIM`**<br>No adverse weather in METAR. Draft claim ready. | **£260 – £520**<br>(UK261 Art. 7(2)(c) rule) | $0.00 (`FIXTURE`) |
| **Case 2: Non-EU Metal** (`DL401`) | JFK → CDG · **Delta Air Lines** (Codeshare) | 3h 30m | Corridors checked | **`INELIGIBLE`**<br>Excluded under Art. 3(1)(b) & CJEU Case C-502/18 (*České aerolinie*). | **€0**<br>(Non-EU metal ex-USA) | **$0 spent**<br>(Telemetry bypassed) |
| **Case 3: Blizzard Alert** (`AF112`) | ORD → CDG · **Air France** (EU Metal) | 4h 10m | Severe blizzard at ORD (`FIXTURE`) | **`FAIL_CLOSED_WEATHER`**<br>Airline holds Art. 5(3) defense. Generates contested claim notice. | **€300 – €600**<br>(Contested Art. 5(3)) | $0.00 (`FIXTURE`) |

---

## 🏆 Protocol Receipt Box & On-Chain Settlement Proof

SkyClaim operates against live Telegraph Protocol smart contracts and decentralized nodes:

| Protocol Component | Network | Address / Identifier | Verifiable Explorer Link |
| :--- | :---: | :--- | :--- |
| **Telegraph Diamond Contract** | Base Sepolia | `0x5a2324aA18613FAD4e44bDF0d6c73Ec1f6D87ff8` | [Basescan Explorer](https://sepolia.basescan.org/address/0x5a2324aA18613FAD4e44bDF0d6c73Ec1f6D87ff8) |
| **Circle USDC (x402 Gate)** | Base Sepolia | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` | [Basescan Explorer](https://sepolia.basescan.org/token/0x036CbD53842c5426634e7929541eC2318f3dCF7e) |
| **Live Node Engine** | HTTP Rail | `https://devnode.telegraphprotocol.com` | [Healthz Check](https://devnode.telegraphprotocol.com/miner-dispatcher/healthz) |
| **Live Verified x402 Purchase** | Base Sepolia | Tx: `0xe08fd142ee4e3ad4a353e074615682c3b5c19c71b5d34a301ba81c9e6064d9db` | [Basescan Tx Link](https://sepolia.basescan.org/tx/0xe08fd142ee4e3ad4a353e074615682c3b5c19c71b5d34a301ba81c9e6064d9db) |
| **Live Corridor Run 1 (JFK)** | Base Sepolia | Tx: `0x84ab1cc501a8b125202e524ca4cae7dff02b7a112b95a9caf7ff3dda517b8145` | [Basescan Tx Link](https://sepolia.basescan.org/tx/0x84ab1cc501a8b125202e524ca4cae7dff02b7a112b95a9caf7ff3dda517b8145) |
| **Live Corridor Run 2 (ORD)** | Base Sepolia | Tx: `0x1af69d658b1475570501718972e5787f6d9d930b1600705c1aaee8368ccb2e18` | [Basescan Tx Link](https://sepolia.basescan.org/tx/0x1af69d658b1475570501718972e5787f6d9d930b1600705c1aaee8368ccb2e18) |

- **Cost Charged:** $0.01 USDC per verified check.
- **Spending Guardrails:** Hard per-call cap: **$0.05 USDC** · Daily spending ceiling: **$5.00 USDC** (`lib/budget-guard.ts`).

---

## 📈 Organic Growth, Education & Independent Testers (20 Growth Points)

SkyClaim fully complies with Section 06 & Section 08 of the Telegraph Hackathon Season II Rules:

1. **Useful Education (5 pts):**
   - [`TUTORIAL.md`](https://github.com/kellycryptos/SkyClaim/blob/main/TUTORIAL.md) — Comprehensive technical tutorial detailing EU261 legal basis, gasless EIP-712 x402 payment challenge handling, and dual-miner consensus.
2. **Ease of Adoption (5 pts):**
   - Zero-barrier setup, offline fallback fixtures, and terminal bot simulator (`npm run bot:sim`).
3. **Organic Distribution (5 pts):**
   - [`GROWTH_POSTS.md`](https://github.com/kellycryptos/SkyClaim/blob/main/GROWTH_POSTS.md) — Technical progress dispatches prepared and queued for publication across separate dates, including hackathon entry disclosure and tagging `@Telegraphprotoc`.
4. **Independent Community Activation & Tester Reports (5 pts):**
   - [`INDEPENDENT_TESTERS.md`](https://github.com/kellycryptos/SkyClaim/blob/main/INDEPENDENT_TESTERS.md) — Public feedback dossier recording real community reproduction runs, feedback, and GitHub issues from independent builders.

---

## 💬 Short Commercial Summary (Season II 5 Questions)

1. **Who is it for?** Transatlantic passengers and corporate travel management desks facing airline delay rejections.
2. **What does it improve?** Eliminates false airline weather excuses at delay time by purchasing cryptographic dual-hub meteorological telemetry for $0.01 USDC.
3. **What does it do today?** Filters non-EU metal ex-USA ($0 spent), queries dual Telegraph miners (`TRAVEL_TRANSIT_LOCK` + `STORM_ALERT`), settles over gasless x402 on Base Sepolia, and outputs substantiated claim packs.
4. **Why would someone adopt it?** Converts 3-to-6 month manual airline disputes into instant statutory claim packages backed by verified on-chain receipts.
5. **How can someone try it?** Clone the repo and run `npm test && npm run bot:sim`, or open `http://localhost:3000`.
