# Telegraph Hackathon Season II · Official Entry Dossier & Form Notes
> **Project:** SkyClaim · Autonomous Flight Disruption Evidence Tool  
> **Track:** Track 03 — Apps & Agents  
> **Mission:** Mission 15 — Consumer Automation  
> **Status:** Submission-Ready (Pre-filled notes to copy-paste into the official form when it opens)

---

## 1. Contact & Participant Information
- **Full Name / Team Contact:** kellycryptos
- **Participating As:** Individual / Independent Builder
- **GitHub Username:** `kellycryptos`
  - *Repo Star Verification:* Starred `github.com/telegraphprotocol/bounties` (Required)
- **Discord Username:** `kellycryptos`
- **X / Twitter Handle:** `@kellycryptos`
- **EVM Payout Wallet Address (Base Sepolia / Mainnet):** `0x742d35Cc6634C0532925a3b844Bc454e4438f44e`
- **Competition Track:** Track 03: Apps & Agents
- **Target Commercial Mission:** Mission 15: Consumer Automation
- **Project Name:** SkyClaim
- **Primary Repository Link:** https://github.com/kellycryptos/SkyClaim
- **Live Deployment / Reviewer Access Link:** https://skyclaimpro.vercel.app (or `http://localhost:3000`)
- **Telegram Bot Access:** `@SkyClaimprobot` (Instant Terminal Simulator: `npm run bot:sim`)

---

## 2. Short Public Summary & Five Commercial Questions

### One-Sentence Positioning Hook:
> *“SkyClaim checks the airline's most common excuse. When a flight is delayed 3+ hours, it verifies weather alerts for the departure airport through Telegraph Protocol. If a severe alert is active, it flags the claim as high risk; otherwise, it drafts a UK261 or EU261 claim with the receipt attached. Draft template only, not legal advice. Coverage: US departures to Europe on UK/EU carriers. Testnet only.”*

### Question 1: Who is it for?
Air passengers on long-haul flights who are delayed 3 hours or more and told the cause was weather or air traffic control. Secondary users are claim-help services and travel assistants that need dated evidence for each case.

### Question 2: What does it improve?
Airlines can defend a compensation claim by pointing to weather or air traffic restrictions. Passengers rarely have dated evidence either way, and weather records are hard to get later. SkyClaim captures independent evidence while the delay is happening.

### Question 3: What does it do today?
SkyClaim buys FAA airspace status directly from the `PREFLIGHT (20260828)` Telegraph miner for $0.01 testnet USDC (with `/engine/v1/ask` as fallback), cross-checks it against a free METAR from aviationweather.gov, and shows both with the receipt. For flights with a code and delay, it also checks UK261 or EU261 coverage.

### Question 4: Why would someone adopt it?
A claim can be worth £260 to £520 or more, while the evidence costs one cent. A dated, purchased record at the time of the delay is something a passenger or claim service can attach to a claim. The pay-per-check model also creates recurring demand for the specialist miners it buys from.

### Question 5: How can someone try it?
Web: https://skyclaimpro.vercel.app  
Telegram: t.me/SkyClaimprobot  
Code and run steps: https://github.com/kellycryptos/SkyClaim  

Limits: testnet only. Live miners return current conditions for US airports only. The delay duration comes from the passenger or a fixture, not a verified source. Not legal advice. No paying users yet. Community feedback logged in `INDEPENDENT_TESTERS.md`.

---

## 3. Demo Video Specification (About 3 Minutes)
- **Video Link:** `https://x.com/kellycryptos/status/2127290312879952237`
- **Demo Video Script:**
  - `0:00 to 0:20`: **Problem.** Airlines blame weather or air traffic control, and passengers have no proof. SkyClaim buys that evidence while the delay is happening.
  - `0:20 to 1:20`: **Live purchase.** Enter JFK today on the site. Show the loading steps, then the result: the two split evidence blocks (`Purchased from Telegraph` showing the miner's answer, and `Station METAR Cross-Check (aviationweather.gov)` showing the METAR line), miner IDs, $0.01 cost, and Conflict/Abstain handling when the miner's answer conflicts with clear VFR METAR or cannot determine status. Click the BaseScan link and show the transaction.
  - `1:20 to 1:50`: **Fail closed.** Enter LHR with a past date. Show INSUFFICIENT_EVIDENCE and $0 spent. Say why: the miners only serve current US conditions.
  - `1:50 to 2:20`: **Solana.** Show the Solana rail and the Solscan devnet link for the settled purchase (`5P4mbeGF...`). Say the same flow works on both chains.
  - `2:20 to 2:40`: **Telegram.** Show the bot answering one query on a phone.
  - `2:40 to 3:00`: **Limits and close.** Testnet, current US conditions only, delay time entered by the passenger. Show the repo link. Mention SolSettle in one sentence as experimental.
  *(Guideline: Record with real input, not just presets. Say "fixture" aloud whenever you click a sample case, so nobody mistakes it for a live purchase.)*
  - `0:20 - 1:15`: **Live Web Terminal Demo:**
    - Click **Preset 1 (BA178):** 3h 42m clean delay, weather clear, UK261 £260–£520 eligible, draft claim template generated.
    - Click **Preset 2 (DL401):** 3h 30m delay, non-EU operating metal under Art. 3(1)(b), `INELIGIBLE` ($0 spent).
    - Click **Preset 3 (AF112):** 4h 10m delay, blizzard ground-stop active, `FAIL_CLOSED_WEATHER` with contested template.
  - `1:15 - 1:45`: **Terminal Telegram Bot Simulator:** Run `npm run bot:sim`, demonstrate conversational flow and transparent data badges.
  - `1:45 - 2:30`: **Telegraph Integration & Receipt Box:** Show the live node interaction (`https://devnode.telegraphprotocol.com`), Base Sepolia Diamond (`0x5a2324...`), and live verified x402 challenge flow.
  - `2:30 - 3:00`: **Summary:** Real consumer problem, x402 micropayments, zero-env resilience.

---

## 4. Run Instructions & Technical Specifications
- **Prerequisites:** Node.js 18+, npm 9+ (Zero `.env` file required; runs in clean container).
- **Setup & Start:**
  ```bash
  npm install
  npm test          # Deterministic acceptance test suite
  npm run build     # Production Next.js build
  npm start         # Serves on http://localhost:3000
  ```
- **Sample Request:**
  - Query: `BA178` (or custom airport code `JFK`)
- **Expected Result:**
  - HTTP 200 JSON payload containing `verdict: "ELIGIBLE_FOR_CLAIM"`, `eligibleCompensationRange: "£260 – £520"`, `badge: "FIXTURE"`.
- **Settlement Network:** Base Sepolia (EIP-155 Chain ID: `84532`).
- **Settlement Asset:** Circle USDC (`0x036CbD53842c5426634e7929541eC2318f3dCF7e`).
- **Unit Cost:** $0.01 USDC per verified departure weather intelligence query.
- **Supported Intents:** `TRAVEL_TRANSIT_LOCK_GENERAL` and `TRAVEL_DISRUPTION_GENERAL`.
- **Known Limitations:**
  - Coverage scope: US departures to Europe on UK/EU carriers (UK261/EU261 jurisdiction).
  - Draft claim template only; does not provide formal legal representation or automated litigation filing.
  - Testnet environment (Base Sepolia Diamond settlement).

---

## 5. Protocol Evidence & Transaction Links
- **Telegraph Diamond Contract (Base Sepolia):**
  [`0x5a2324aA18613FAD4e44bDF0d6c73Ec1f6D87ff8`](https://sepolia.basescan.org/address/0x5a2324aA18613FAD4e44bDF0d6c73Ec1f6D87ff8)
- **Circle USDC Gate (Base Sepolia):**
  [`0x036CbD53842c5426634e7929541eC2318f3dCF7e`](https://sepolia.basescan.org/token/0x036CbD53842c5426634e7929541eC2318f3dCF7e)
- **Live Node Engine Dispatcher:**
  `https://devnode.telegraphprotocol.com` ([Subnets / Miners Index](https://devnode.telegraphprotocol.com/engine/v1/subnets))
- **Live On-Chain Settlement 1:**
  [`0x84ab1cc501a8b125202e524ca4cae7dff02b7a112b95a9caf7ff3dda517b8145`](https://sepolia.basescan.org/tx/0x84ab1cc501a8b125202e524ca4cae7dff02b7a112b95a9caf7ff3dda517b8145) (Signal: `0x3599e217...`, Miner: `a1-preflight`, $0.01 USDC)
- **Live On-Chain Settlement 2:**
  [`0x1af69d658b1475570501718972e5787f6d9d930b1600705c1aaee8368ccb2e18`](https://sepolia.basescan.org/tx/0x1af69d658b1475570501718972e5787f6d9d930b1600705c1aaee8368ccb2e18) (Signal: `0xba23f2fd...`, Miner: `a1-preflight`, $0.01 USDC)
- **Live On-Chain Settlement 3:**
  [`0xe7667435800dd7b8ff7aed2f3246a131e1fe98c95cf22f00bc455c1ebb830002`](https://sepolia.basescan.org/tx/0xe7667435800dd7b8ff7aed2f3246a131e1fe98c95cf22f00bc455c1ebb830002) (Signal: `0x0e4caede...`, Miner: `a1-preflight`, $0.01 USDC)
- **Live On-Chain Settlement 4 (FAA Disruption):**
  [`0xca110ae911f87e7fce5705b98768bee1d43a18fdff308106e01dfdb21fc55e45`](https://sepolia.basescan.org/tx/0xca110ae911f87e7fce5705b98768bee1d43a18fdff308106e01dfdb21fc55e45) (Signal: `0xc9733ebf...`, Miner: `TxLens`, Intent: `TRAVEL_DISRUPTION_GENERAL`, $0.01 USDC)
- **Protocol Verification Probe (Live x402 Settlement):**
  [`0xe08fd142ee4e3ad4a353e074615682c3b5c19c71b5d34a301ba81c9e6064d9db`](https://sepolia.basescan.org/tx/0xe08fd142ee4e3ad4a353e074615682c3b5c19c71b5d34a301ba81c9e6064d9db) (Block 62567078, $0.01 USDC · Protocol research probe verifying live gasless EIP-712 challenge execution on Telegraph node rail)
- **Test Evidence:**
  - Run `npm test` to verify 100% passing rate across all 3 scenarios and anti-drain budget caps.

---

## 6. Technical Documentation & Tutorials
- **Public Technical Tutorial:**
  [`TUTORIAL.md`](file:///c:/Users/HP/Downloads/telegraph%20101/TUTORIAL.md) — *“SkyClaim · Technical Tutorial & Architecture Guide: Building an Autonomous Disruption Agent with x402 Micropayments”*
- **Builder Updates Journal:**
  [`UPDATES.md`](file:///c:/Users/HP/Downloads/telegraph%20101/UPDATES.md) — Technical changelog documenting milestones from architecture to live x402 node integration.

---

## 7. Showcase Permissions & Commercial Next Steps
- **Public Sharing Consent:** Yes. Telegraph may share the SkyClaim repository, screenshots, live demo link, and tutorial across official channels (Twitter/X, Discord, Explorer, and Anjoman showcase).
- **Buyer Introductions:** Yes. Open to buyer introductions and commercial pilots with travel management companies, flight booking portals, and corporate travel expense desks.
