# Telegraph Hackathon Season II · Part 1 Entry Dossier & Form Notes (Track 03 / Mission 15)
> **Season II Part 2 Update:** For the Part 2 Tracks 1–3 submission (**16 Miners `#6764`–`#6779`**, **Eval Pool: `561` qualifying [`556` eligible + `5` admitted] of `974` uploaded across `34` intents**, **3 WASM Adapters `#2181`–`#2183`**, and **53 Anjoman entries** under `0x5392fa51f3A62A10Eba58f11a477d457fc81575c`), see [`part2/SUBMISSION_GUIDE.md`](part2/SUBMISSION_GUIDE.md) and [`README.md`](README.md). This file preserves the Part 1 Track 03 / Mission 15 dossier.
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
- **EVM Payout & Miner Registration Wallet Address:** `0x5392fa51f3A62A10Eba58f11a477d457fc81575c`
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
Air passengers on long-haul US-to-Europe flights (UK/EU carriers) who are delayed 3 hours or more and told the cause was weather or air traffic control. Secondary users are claim-help services and corporate travel assistants that need timestamped, independent evidence for each case.

### Question 2: What does it improve?
Airlines can defend a compensation claim by pointing to weather or air traffic restrictions. Passengers rarely have dated evidence either way, and weather records are hard to get later. SkyClaim captures and cross-checks independent evidence while the delay is happening, at $0.01 testnet USDC per check instead of trying to reconstruct historical records months later.

### Question 3: What does it do today?
You enter a flight or US departure airport. SkyClaim checks UK261/EU261 coverage (operating carrier and 3h/4h delay threshold rules), buys live FAA airspace status directly from the `PREFLIGHT` (`20260828`) miner via Telegraph x402 at $0.01 testnet USDC per purchase (falling back to `/engine/v1/ask`), and cross-checks it on the web app against a station METAR from `aviationweather.gov` (the Telegram bot `@SkyClaimprobot` returns Telegraph evidence only). Conflicting, unstructured (`disrupted: null`), past-date, non-US, `<3h` delay, or non-EU-metal queries fail closed to `INSUFFICIENT_EVIDENCE` or `INELIGIBLE` ($0 spent on pre-query blocks). When evidence supports a claim, it shows the verdict, compensation range, on-chain receipt, and draft claim letter. Verified live on Base Sepolia (`0x77d0b7de07500b107370a526f1af9a7945582b9c619b51e428d5c49ea67f3719`) and Solana Devnet (`4mhfq77T9jMikWV7C66o8MYKATk1Wafv27cMKoCyTJbcGQf3TcbFx46nFgMSkTxP1WKXq4md9oxyMvwR7KmB1A5w`) at $0.01 USDC per check (12 logged app purchases in `evidence/live-test-log.md`).

### Question 4: Why would someone adopt it?
A valid UK261/EU261 claim can be worth £260–£520 or €300–€600, while the evidence check costs $0.01. Capturing a dated, on-chain purchased record during the delay gives passengers and claim services immediate documentation to attach to a claim, and creates recurring pay-per-check demand for specialist Telegraph miners.

### Question 5: How can someone try it?
Web App: https://skyclaimpro.vercel.app
Telegram Bot: https://t.me/SkyClaimprobot (Terminal simulator: `npm run bot:sim`)
GitHub: https://github.com/kellycryptos/SkyClaim
Run locally (zero-config): `npm install && npm test && npm start`
Live Base Sepolia purchase: `npm run purchase:live`
Live Solana Devnet purchase: `npm run purchase:consumer-solana`

Limits: Testnet only (Base Sepolia & Solana Devnet). Live miners return current conditions for US airports only. The delay duration is entered by the user or provided by fixtures, not an ADS-B feed. Draft claim letters are informational templates, not legal advice. No paying users yet. Community feedback logged in `INDEPENDENT_TESTERS.md`.

---

## 3. Demo Video Specification (About 3 Minutes)
- **Video Link:** `https://x.com/kellycryptos/status/2127290312879952237`
- **Demo Video Script:**
  - `0:00 to 0:20`: **Problem.** Airlines blame weather or air traffic control, and passengers have no proof. SkyClaim buys that evidence while the delay is happening.
  - `0:20 to 1:20`: **Live purchase.** Enter JFK today on the site. Show the loading steps, then the result: the two split evidence blocks (`Purchased from Telegraph` showing the miner's answer, and `Station METAR Cross-Check (aviationweather.gov)` showing the METAR line), miner IDs, $0.01 cost, and Conflict/Abstain handling when the miner's answer conflicts with clear VFR METAR or cannot determine status. Click the BaseScan link and show the transaction.
  - `1:20 to 1:50`: **Fail closed.** Enter LHR with a past date. Show INSUFFICIENT_EVIDENCE and $0 spent. Say why: the miners only serve current US conditions.
  - `1:50 to 2:20`: **Solana.** Show the Solana rail and the Solscan devnet link for the settled `PREFLIGHT (20260828)` purchase (`4mhfq77T...`). Say the same flow works on both chains.
  - `2:20 to 2:40`: **Telegram.** Show `@SkyClaimprobot` answering one query on a phone (Telegraph-only evidence).
  - `2:40 to 3:00`: **Limits and close.** Testnet, current US conditions only, delay time entered by the passenger. Show the repo link. Mention SolSettle in one sentence as experimental.
  *(Guideline: Record with real input, not just presets. Say "fixture" aloud whenever you click a sample case, so nobody mistakes it for a live purchase.)*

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
