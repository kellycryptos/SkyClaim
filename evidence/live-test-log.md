# SkyClaim · Live Testnet Evidence Log

> **Test Date (UTC):** 2026-11-30T06:51:52.417Z
> **Target Endpoint:** `https://skyclaimpro.vercel.app/api/claim`
> **Total Spend:** $0.10 USDC (5 Base Sepolia @ $0.01 + 5 Solana Devnet @ $0.01; 4 negative checks @ $0.00)
>
> **Reliability Note (Added Post-Audit):** During follow-up testing, `ChainSight` (Miner ID `302`) was found to return unreliable/LLM-like `disrupted` values (e.g., reporting `disrupted: true` for JFK and LAX alongside clear `10SM` `VFR` METARs, and returning "Unable to determine" with `disrupted: null` 10 seconds later). All verdicts below that relied solely on `ChainSight`'s `disrupted` flag or prose are marked **`miner-reported, unverified`**. SkyClaim was subsequently updated with Conflict and Abstain safety rules so that a disruption claim conflicting with a clear `VFR >= 5SM` METAR (or any `disrupted: null` / unable-to-determine answer) fails closed to `INSUFFICIENT_EVIDENCE`.

---

## Part 1: Live Purchases (5 Base Sepolia + 5 Solana Devnet)

| # | Chain & Rail | Query | Timestamp (UTC) | Intent | Miner (Name & ID) | Verdict & Badge | Cost | Explorer Link | On-Chain Verification |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Base Sepolia (x402 EIP-712) | `JFK` (2026-11-30) | `2026-11-30T06:48:03.354Z` | `TRAVEL_DISRUPTION_GENERAL` | ChainSight â Universal Intelligence & Data Oracle (`302`) | `FAIL_CLOSED_WEATHER` *(miner-reported, unverified)* · `LIVE` | $0.01 | [BaseScan](https://sepolia.basescan.org/tx/0xa04824dc5df74d40ad7c4ba6581da21a05a81a1637e799886a1f3ab069563f81) | Confirmed $0.01 USDC to `0xC0A3FB6d3F1f4B54617d29ffbdA4663Af5F96e2e` (block 65497034) |
| 2 | Base Sepolia (x402 EIP-712) | `ATL` (2026-11-30) | `2026-11-30T06:49:17.407Z` | `TRAVEL_DISRUPTION_GENERAL` | ChainSight — Universal Intelligence & Data Oracle (`302`) | `ELIGIBLE_FOR_CLAIM` *(miner-reported, unverified)* · `LIVE` | $0.01 | [BaseScan](https://sepolia.basescan.org/tx/0x7d4f8734f2d72de61e1cc8caef2f4e52f4887e52608d1c99cf15c64fb7b8473d) | Confirmed $0.01 USDC to `0xC0A3FB6d3F1f4B54617d29ffbdA4663Af5F96e2e` (block 65497403) |
| 3 | Base Sepolia (x402 EIP-712) | `ORD` (2026-11-30) | `2026-11-30T06:49:28.245Z` | `TRAVEL_DISRUPTION_GENERAL` | ChainSight — Universal Intelligence & Data Oracle (`302`) | `ELIGIBLE_FOR_CLAIM` *(miner-reported, unverified)* · `LIVE` | $0.01 | [BaseScan](https://sepolia.basescan.org/tx/0xafc1cad297e687c299060154c21c342c8b30c696b030c3dfaf9f154a449f065b) | Confirmed $0.01 USDC to `0xC0A3FB6d3F1f4B54617d29ffbdA4663Af5F96e2e` (block 65497461) |
| 4 | Base Sepolia (x402 EIP-712) | `LAX` (2026-11-30) | `2026-11-30T06:49:38.604Z` | `TRAVEL_DISRUPTION_GENERAL` | ChainSight — Universal Intelligence & Data Oracle (`302`) | `FAIL_CLOSED_WEATHER` *(miner-reported, unverified)* · `LIVE` | $0.01 | [BaseScan](https://sepolia.basescan.org/tx/0x95e4e508cee58ed570ab4946f855d6d6f47f4d89db359ac5b953f6d71a865beb) | Confirmed $0.01 USDC to `0xC0A3FB6d3F1f4B54617d29ffbdA4663Af5F96e2e` (block 65497513) |
| 5 | Base Sepolia (x402 EIP-712) | `DFW` (2026-11-30) | `2026-11-30T06:49:48.735Z` | `TRAVEL_DISRUPTION_GENERAL` | ChainSight — Universal Intelligence & Data Oracle (`302`) | `ELIGIBLE_FOR_CLAIM` *(miner-reported, unverified)* · `LIVE` | $0.01 | [BaseScan](https://sepolia.basescan.org/tx/0x72ed1a8a1f31a4b4dae875419028e4629df1084f48d49b31dd2723008c9ce9c7) | Confirmed $0.01 USDC to `0xC0A3FB6d3F1f4B54617d29ffbdA4663Af5F96e2e` (block 65497566) |
| 6 | Solana Devnet (x402 SVM) | `JFK` (2026-11-30) | `2026-11-30T06:48:36.519Z` | `TRAVEL_DISRUPTION_GENERAL` | ChainSight â Universal Intelligence & Data Oracle (`302`) | `ELIGIBLE_FOR_CLAIM` *(miner-reported, unverified)* · `LIVE` | $0.01 | [Solscan](https://solscan.io/tx/2x1TxbqdzbhamUQrx68Dp8acEDETPtbiS9JVMkbYXeUzRyoRW8h21i95RMusp2omwoU6KindHp9u8Pr26Z6f4JPm?cluster=devnet) | Confirmed $0.01 USDC to `9281pU7E7XBeA2GKzY9cNLwwww2niHacUXBTEbz4RS2d` (slot 527861353) |
| 7 | Solana Devnet (x402 SVM) | `ATL` (2026-11-30) | `2026-11-30T06:49:59.085Z` | `TRAVEL_DISRUPTION_GENERAL` | ChainSight — Universal Intelligence & Data Oracle (`302`) | `ELIGIBLE_FOR_CLAIM` *(miner-reported, unverified)* · `LIVE` | $0.01 | [Solscan](https://solscan.io/tx/wUTqvsBqWwg3fh5GBKTm83Eyh1KMkhkHY4EXjhNY83vHcg733mmjh6BGGRQ82rX47DoatEiPaNpHEjxLtPw25qQ?cluster=devnet) | Confirmed $0.01 USDC to `9281pU7E7XBeA2GKzY9cNLwwww2niHacUXBTEbz4RS2d` (slot 527861696) |
| 8 | Solana Devnet (x402 SVM) | `ORD` (2026-11-30) | `2026-11-30T06:50:08.963Z` | `TRAVEL_DISRUPTION_GENERAL` | ChainSight — Universal Intelligence & Data Oracle (`302`) | `ELIGIBLE_FOR_CLAIM` *(miner-reported, unverified)* · `LIVE` | $0.01 | [Solscan](https://solscan.io/tx/qn8cARGkcBBEqDdyQ62NdnJG6L38ohqyUPJwoD3p9YoDtPKAoxjwWUU1e1j5C8BEXkZZuJv7sWNLtBCEwF4Ecct?cluster=devnet) | Confirmed $0.01 USDC to `9281pU7E7XBeA2GKzY9cNLwwww2niHacUXBTEbz4RS2d` (slot 527861738) |
| 9 | Solana Devnet (x402 SVM) | `LAX` (2026-11-30) | `2026-11-30T06:50:20.993Z` | `TRAVEL_DISRUPTION_GENERAL` | ChainSight — Universal Intelligence & Data Oracle (`302`) | `ELIGIBLE_FOR_CLAIM` *(miner-reported, unverified)* · `LIVE` | $0.01 | [Solscan](https://solscan.io/tx/3ePfwc7ZzgU8jCLn4C5qUWns2EDqdbRTByzrmWLCfT9S6JPHPMTMAPWAuoc1z5kNv63CS57fVr2MR3cnoT95nStr?cluster=devnet) | Confirmed $0.01 USDC to `9281pU7E7XBeA2GKzY9cNLwwww2niHacUXBTEbz4RS2d` (slot 527861780) |
| 10 | Solana Devnet (x402 SVM) | `DFW` (2026-11-30) | `2026-11-30T06:50:32.456Z` | `TRAVEL_DISRUPTION_GENERAL` | ChainSight — Universal Intelligence & Data Oracle (`302`) | `ELIGIBLE_FOR_CLAIM` *(miner-reported, unverified)* · `LIVE` | $0.01 | [Solscan](https://solscan.io/tx/2w8dTrwGY5J4BeN375ax9UzZcQgpRbpqGwwwu3KerTikZBmrbjto9izT9SSXoZPzSS963g8ZmX5PACdF5nR3bTp6?cluster=devnet) | Confirmed $0.01 USDC to `9281pU7E7XBeA2GKzY9cNLwwww2niHacUXBTEbz4RS2d` (slot 527861830) |

### Exact Telemetry & Transaction Details

#### 1. Base Sepolia · `JFK`
- **Timestamp (UTC):** `2026-11-30T06:48:03.354Z`
- **Intent & Miner:** `TRAVEL_DISRUPTION_GENERAL` · ChainSight â Universal Intelligence & Data Oracle (ID: `302`)
- **Verdict & Badge:** `FAIL_CLOSED_WEATHER` · `LIVE`
- **Miner's Answer:** Departure (JFK): Ongoing severe thunderstorms in the New York area are causing runway closures and reduced airâtraffic capacity at JFK Airport.
- **METAR Cross-Check:** `METAR KJFK 300551Z 16011KT 10SM SCT120 BKN160 BKN250 13/11 A2986 RMK SLP111 T01330106 10133 20106 56012 $`
- **Cost:** $0.01 USDC
- **Tx Hash / Signature:** `0xa04824dc5df74d40ad7c4ba6581da21a05a81a1637e799886a1f3ab069563f81`
- **Explorer URL:** https://sepolia.basescan.org/tx/0xa04824dc5df74d40ad7c4ba6581da21a05a81a1637e799886a1f3ab069563f81

#### 2. Base Sepolia · `ATL`
- **Timestamp (UTC):** `2026-11-30T06:49:17.407Z`
- **Intent & Miner:** `TRAVEL_DISRUPTION_GENERAL` · ChainSight — Universal Intelligence & Data Oracle (ID: `302`)
- **Verdict & Badge:** `ELIGIBLE_FOR_CLAIM` · `LIVE`
- **Miner's Answer:** Departure (ATL): Current weather and air‑traffic conditions at Hartsfield‑Jackson Atlanta International Airport are normal, and the FAA's traffic flow management is operating without restrictions.
- **METAR Cross-Check:** `METAR KATL 300552Z 27014G19KT 10SM FEW040 SCT150 12/08 A2987 RMK AO2 SLP115 60022 T01170083 10161 20117 51016 $`
- **Cost:** $0.01 USDC
- **Tx Hash / Signature:** `0x7d4f8734f2d72de61e1cc8caef2f4e52f4887e52608d1c99cf15c64fb7b8473d`
- **Explorer URL:** https://sepolia.basescan.org/tx/0x7d4f8734f2d72de61e1cc8caef2f4e52f4887e52608d1c99cf15c64fb7b8473d

#### 3. Base Sepolia · `ORD`
- **Timestamp (UTC):** `2026-11-30T06:49:28.245Z`
- **Intent & Miner:** `TRAVEL_DISRUPTION_GENERAL` · ChainSight — Universal Intelligence & Data Oracle (ID: `302`)
- **Verdict & Badge:** `ELIGIBLE_FOR_CLAIM` · `LIVE`
- **Miner's Answer:** Departure (ORD): No reported delays, cancellations, or weather issues for flights to/from Chicago O'Hare (ORD) at this time.
- **METAR Cross-Check:** `METAR KORD 300551Z 30008KT 10SM FEW028 01/M04 A2988 RMK AO2 SLP121 T00061044 10061 20006 400830006 51025 $`
- **Cost:** $0.01 USDC
- **Tx Hash / Signature:** `0xafc1cad297e687c299060154c21c342c8b30c696b030c3dfaf9f154a449f065b`
- **Explorer URL:** https://sepolia.basescan.org/tx/0xafc1cad297e687c299060154c21c342c8b30c696b030c3dfaf9f154a449f065b

#### 4. Base Sepolia · `LAX`
- **Timestamp (UTC):** `2026-11-30T06:49:38.604Z`
- **Intent & Miner:** `TRAVEL_DISRUPTION_GENERAL` · ChainSight — Universal Intelligence & Data Oracle (ID: `302`)
- **Verdict & Badge:** `FAIL_CLOSED_WEATHER` · `LIVE`
- **Miner's Answer:** Departure (LAX): Severe winter storm system moving in from the Pacific Northwest is causing low visibility and runway de‑icing requirements at LAX, leading to a backlog of departures and arrivals.
- **METAR Cross-Check:** `SPECI KLAX 300615Z 33005KT 10SM FEW020 BKN030 BKN050 19/15 A2998 RMK AO2 T01940150 $`
- **Cost:** $0.01 USDC
- **Tx Hash / Signature:** `0x95e4e508cee58ed570ab4946f855d6d6f47f4d89db359ac5b953f6d71a865beb`
- **Explorer URL:** https://sepolia.basescan.org/tx/0x95e4e508cee58ed570ab4946f855d6d6f47f4d89db359ac5b953f6d71a865beb

#### 5. Base Sepolia · `DFW`
- **Timestamp (UTC):** `2026-11-30T06:49:48.735Z`
- **Intent & Miner:** `TRAVEL_DISRUPTION_GENERAL` · ChainSight — Universal Intelligence & Data Oracle (ID: `302`)
- **Verdict & Badge:** `ELIGIBLE_FOR_CLAIM` · `LIVE`
- **Miner's Answer:** Departure (DFW): No reported weather issues, air traffic control constraints, or airline operational problems affecting Dallas/Fort Worth (DFW) at this time.
- **METAR Cross-Check:** `METAR KDFW 300553Z 31007KT 10SM FEW250 06/00 A3018 RMK AO2 SLP218 T00610000 10128 20061 401830061 50003`
- **Cost:** $0.01 USDC
- **Tx Hash / Signature:** `0x72ed1a8a1f31a4b4dae875419028e4629df1084f48d49b31dd2723008c9ce9c7`
- **Explorer URL:** https://sepolia.basescan.org/tx/0x72ed1a8a1f31a4b4dae875419028e4629df1084f48d49b31dd2723008c9ce9c7

#### 6. Solana Devnet · `JFK`
- **Timestamp (UTC):** `2026-11-30T06:48:36.519Z`
- **Intent & Miner:** `TRAVEL_DISRUPTION_GENERAL` · ChainSight â Universal Intelligence & Data Oracle (ID: `302`)
- **Verdict & Badge:** `ELIGIBLE_FOR_CLAIM` · `LIVE`
- **Miner's Answer:** Departure (JFK): Severe winter weather across the Northeast is causing widespread congestion at New YorkâJFK, with low visibility and runway deâicing operations slowing arrivals and departures.
- **METAR Cross-Check:** `METAR KJFK 300551Z 16011KT 10SM SCT120 BKN160 BKN250 13/11 A2986 RMK SLP111 T01330106 10133 20106 56012 $`
- **Cost:** $0.01 USDC
- **Tx Hash / Signature:** `2x1TxbqdzbhamUQrx68Dp8acEDETPtbiS9JVMkbYXeUzRyoRW8h21i95RMusp2omwoU6KindHp9u8Pr26Z6f4JPm`
- **Explorer URL:** https://solscan.io/tx/2x1TxbqdzbhamUQrx68Dp8acEDETPtbiS9JVMkbYXeUzRyoRW8h21i95RMusp2omwoU6KindHp9u8Pr26Z6f4JPm?cluster=devnet

#### 7. Solana Devnet · `ATL`
- **Timestamp (UTC):** `2026-11-30T06:49:59.085Z`
- **Intent & Miner:** `TRAVEL_DISRUPTION_GENERAL` · ChainSight — Universal Intelligence & Data Oracle (ID: `302`)
- **Verdict & Badge:** `ELIGIBLE_FOR_CLAIM` · `LIVE`
- **Miner's Answer:** Departure (ATL): No reported weather issues, air traffic control delays, or airline operational problems for flights to/from ATL at this time.
- **METAR Cross-Check:** `METAR KATL 300552Z 27014G19KT 10SM FEW040 SCT150 12/08 A2987 RMK AO2 SLP115 60022 T01170083 10161 20117 51016 $`
- **Cost:** $0.01 USDC
- **Tx Hash / Signature:** `wUTqvsBqWwg3fh5GBKTm83Eyh1KMkhkHY4EXjhNY83vHcg733mmjh6BGGRQ82rX47DoatEiPaNpHEjxLtPw25qQ`
- **Explorer URL:** https://solscan.io/tx/wUTqvsBqWwg3fh5GBKTm83Eyh1KMkhkHY4EXjhNY83vHcg733mmjh6BGGRQ82rX47DoatEiPaNpHEjxLtPw25qQ?cluster=devnet

#### 8. Solana Devnet · `ORD`
- **Timestamp (UTC):** `2026-11-30T06:50:08.963Z`
- **Intent & Miner:** `TRAVEL_DISRUPTION_GENERAL` · ChainSight — Universal Intelligence & Data Oracle (ID: `302`)
- **Verdict & Badge:** `ELIGIBLE_FOR_CLAIM` · `LIVE`
- **Miner's Answer:** Departure (ORD): No current reports of weather, air‑traffic control, or operational issues affecting flights to or from ORD.
- **METAR Cross-Check:** `METAR KORD 300551Z 30008KT 10SM FEW028 01/M04 A2988 RMK AO2 SLP121 T00061044 10061 20006 400830006 51025 $`
- **Cost:** $0.01 USDC
- **Tx Hash / Signature:** `qn8cARGkcBBEqDdyQ62NdnJG6L38ohqyUPJwoD3p9YoDtPKAoxjwWUU1e1j5C8BEXkZZuJv7sWNLtBCEwF4Ecct`
- **Explorer URL:** https://solscan.io/tx/qn8cARGkcBBEqDdyQ62NdnJG6L38ohqyUPJwoD3p9YoDtPKAoxjwWUU1e1j5C8BEXkZZuJv7sWNLtBCEwF4Ecct?cluster=devnet

#### 9. Solana Devnet · `LAX`
- **Timestamp (UTC):** `2026-11-30T06:50:20.993Z`
- **Intent & Miner:** `TRAVEL_DISRUPTION_GENERAL` · ChainSight — Universal Intelligence & Data Oracle (ID: `302`)
- **Verdict & Badge:** `ELIGIBLE_FOR_CLAIM` · `LIVE`
- **Miner's Answer:** Departure (LAX): Severe winter storm system moving in from the Pacific Northwest is causing low visibility and runway de‑icing delays at LAX, pushing many departures back 30‑90 minutes.
- **METAR Cross-Check:** `SPECI KLAX 300615Z 33005KT 10SM FEW020 BKN030 BKN050 19/15 A2998 RMK AO2 T01940150 $`
- **Cost:** $0.01 USDC
- **Tx Hash / Signature:** `3ePfwc7ZzgU8jCLn4C5qUWns2EDqdbRTByzrmWLCfT9S6JPHPMTMAPWAuoc1z5kNv63CS57fVr2MR3cnoT95nStr`
- **Explorer URL:** https://solscan.io/tx/3ePfwc7ZzgU8jCLn4C5qUWns2EDqdbRTByzrmWLCfT9S6JPHPMTMAPWAuoc1z5kNv63CS57fVr2MR3cnoT95nStr?cluster=devnet

#### 10. Solana Devnet · `DFW`
- **Timestamp (UTC):** `2026-11-30T06:50:32.456Z`
- **Intent & Miner:** `TRAVEL_DISRUPTION_GENERAL` · ChainSight — Universal Intelligence & Data Oracle (ID: `302`)
- **Verdict & Badge:** `ELIGIBLE_FOR_CLAIM` · `LIVE`
- **Miner's Answer:** Departure (DFW): Severe winter weather across the Dallas‑Fort Worth area is causing snow and low visibility, leading to runway de‑icing procedures and reduced airport capacity.
- **METAR Cross-Check:** `METAR KDFW 300553Z 31007KT 10SM FEW250 06/00 A3018 RMK AO2 SLP218 T00610000 10128 20061 401830061 50003`
- **Cost:** $0.01 USDC
- **Tx Hash / Signature:** `2w8dTrwGY5J4BeN375ax9UzZcQgpRbpqGwwwu3KerTikZBmrbjto9izT9SSXoZPzSS963g8ZmX5PACdF5nR3bTp6`
- **Explorer URL:** https://solscan.io/tx/2w8dTrwGY5J4BeN375ax9UzZcQgpRbpqGwwwu3KerTikZBmrbjto9izT9SSXoZPzSS963g8ZmX5PACdF5nR3bTp6?cluster=devnet

---

## Negative Checks ($0.00 Spent, No Receipt)

| Check | HTTP Status | Verdict / Error | Badge | Cost | Receipt Present |
| :--- | :--- | :--- | :--- | :--- | :--- |
| LHR with past date | 200 | `INSUFFICIENT_EVIDENCE` | `LIVE` | $0.00 | No |
| Past date with US airport (JFK) | 200 | `INSUFFICIENT_EVIDENCE` | `LIVE` | $0.00 | No |
| DL401 (non-EU metal) | 200 | `INELIGIBLE` | `FIXTURE` | $0.00 | No |
| Invalid input (INVALID99999) | 400 | `Invalid flight number or airport code. Examples: BA178, DL401, AF112, or US departure hubs JFK, ORD, BOS, KEWR.` | `N/A` | $0.00 | No |

---

## Post-Fix Verification: Direct `PREFLIGHT (20260828)` Purchases (Both Rails Match)

| # | Chain & Rail | Query | Timestamp (UTC) | Miner (Name & ID) | What Was Bought | Verdict & Status | Cost | Explorer Link |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 11 | Base Sepolia (x402 EIP-712) | `JFK` (2026-11-30) | `2026-11-30T08:58:39Z` | PREFLIGHT Infrastructure Signals (`20260828`) | PREFLIGHT, FAA status, $0.01 | `AIRPORT_EVIDENCE` · `METAR shows light rain, rapidly falling pressure (PRESFR). The purchased miner reports Normal operations (unverified).` | $0.01 | [BaseScan](https://sepolia.basescan.org/tx/0x77d0b7de07500b107370a526f1af9a7945582b9c619b51e428d5c49ea67f3719) |
| 12 | Solana Devnet (x402 SVM) | `JFK` (2026-11-30) | `2026-11-30T08:58:45Z` | PREFLIGHT Infrastructure Signals (`20260828`) | PREFLIGHT, FAA status, $0.01 | `AIRPORT_EVIDENCE` · `METAR shows light rain, rapidly falling pressure (PRESFR). The purchased miner reports Normal operations (unverified).` | $0.01 | [Solscan](https://solscan.io/tx/4mhfq77T9jMikWV7C66o8MYKATk1Wafv27cMKoCyTJbcGQf3TcbFx46nFgMSkTxP1WKXq4md9oxyMvwR7KmB1A5w?cluster=devnet) |
