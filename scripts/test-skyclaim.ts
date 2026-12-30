import assert from "assert";

async function runTests() {
  console.log("=== SKYCLAIM: ZERO-ENV SANDBOX CI/CD TEST SUITE ===");

  const {
    verifyFlightDisruption,
    normalizeDirectPreflightResponse,
    detectMetarHazards,
    SKYCLAIM_PRESETS,
    SKYCLAIM_CONFIG,
    INITIAL_LEDGER,
    resolveCarrierInfo,
  } = await import("../lib/skyclaim-consensus");
  const { checkRateLimit, checkAndRecordBudget } = await import("../lib/budget-guard");

  // 1. Verify 3 Presets
  console.log("[1/21] Validating 3 Reviewer Acceptance Presets...");
  assert.strictEqual(SKYCLAIM_PRESETS.length, 3, "Must have exactly 3 presets");
  console.log("  ✓ 3 presets loaded (BA178, DL401, AF112)");

  // 2. Scenario 1: Clean Delay (Hypothetical BA178 JFK -> LHR)
  console.log("[2/21] Testing Scenario 1: Clean Delay (Hypothetical BA178 JFK -> LHR)...");
  const res1 = await verifyFlightDisruption("BA178", "2026-11-22", true);
  assert.strictEqual(res1.verdict, "ELIGIBLE_FOR_CLAIM", "BA178 must be ELIGIBLE_FOR_CLAIM");
  assert.strictEqual(res1.badge, "FIXTURE", "Preset must carry FIXTURE badge");
  assert(res1.eligibleCompensationRange.includes("€300") || res1.eligibleCompensationRange.includes("£260"), "Compensation must note statutory range");
  assert(res1.statutoryRegulation === "EU261" || res1.statutoryRegulation === "UK261", "Statutory regulation must be EU261 or UK261");
  assert.strictEqual(res1.flight.arrivalDelayMinutes, 222, "Arrival delay must be 222 min (3h 42m)");
  assert.strictEqual(res1.flight.operatingCarrier, "British Airways", "Operating carrier must be British Airways");
  assert.strictEqual(res1.flight.isOperatingCarrierEUUK, true, "Operating carrier must be EU/UK");
  assert.strictEqual(res1.weather.departureAirport, "JFK", "Departure airport must be JFK");
  assert.strictEqual(res1.weather.arrivalAirport, "LHR", "Arrival airport must be LHR");
  assert.strictEqual(res1.weather.bothCorridorsClear, true, "Both corridors must be clear");
  assert.strictEqual(res1.weather.hasSevereStormAlert, false, "Weather must be clear");
  assert(res1.draftClaimLetter.includes("BA178"), "Claim letter must contain flight number");
  console.log(`  ✓ BA178 passed: ${res1.verdict} (${res1.eligibleCompensationRange}) [${res1.badge}]`);

  // 3. Scenario 2: Non-EU Operating Carrier Check (Hypothetical DL401 JFK -> CDG)
  console.log("[3/21] Testing Scenario 2: Operating Metal Check (DL401 JFK -> CDG)...");
  const res2 = await verifyFlightDisruption("DL401", "2026-11-22", true);
  assert.strictEqual(res2.verdict, "INELIGIBLE", "DL401 must be INELIGIBLE");
  assert.strictEqual(res2.badge, "FIXTURE", "Preset must carry FIXTURE badge");
  assert.strictEqual(res2.flight.operatingCarrier, "Delta Air Lines", "Operating carrier must be Delta Air Lines");
  assert.strictEqual(res2.flight.isOperatingCarrierEUUK, false, "Delta must be recognized as non-EU metal");
  assert(
    res2.flight.operatingCarrierExclusionReason?.includes("not covered by EU261"),
    "Must explain non-EU operating metal exclusion under Art. 3(1)(b)"
  );
  assert.strictEqual(res2.flight.arrivalDelayMinutes, 210, "Arrival delay must be 210 min (3h 30m)");
  assert.strictEqual(res2.totalCostUsd, 0, "Cost must be $0.00");
  assert(res2.draftClaimLetter.includes("non-EU carrier"), "Assessment must explain non-EU carrier exclusion");
  console.log(`  ✓ DL401 passed: ${res2.verdict} (Operating carrier: Delta not EU metal ex-USA under Art. 3(1)(b)) [${res2.badge}]`);

  // 4. Scenario 3: Delay with Weather Risk (Hypothetical AF112 ORD -> CDG)
  console.log("[4/21] Testing Scenario 3: Weather Defense / Contested Claim (AF112 ORD -> CDG)...");
  const res3 = await verifyFlightDisruption("AF112", "2026-11-22", true);
  assert.strictEqual(res3.verdict, "FAIL_CLOSED_WEATHER", "AF112 must trigger FAIL_CLOSED_WEATHER");
  assert.strictEqual(res3.badge, "FIXTURE", "Preset must carry FIXTURE badge");
  assert.strictEqual(res3.flight.operatingCarrier, "Air France", "Operating carrier must be Air France");
  assert.strictEqual(res3.statutoryRegulation, "EU261", "Statutory regulation must be EU261");
  assert.strictEqual(res3.weather.hasSevereDepartureAlert, true, "Departure blizzard alert must be flagged");
  assert.strictEqual(res3.weather.bothCorridorsClear, false, "Corridor must not be marked clear");
  assert(
    res3.eligibleCompensationRange.includes("€600"),
    "Compensation must show statutory baseline €600 with Art. 5(3) condition"
  );
  assert(
    res3.draftClaimLetter.includes("CONTESTED CLAIM TEMPLATE"),
    "Draft claim letter must be a specialized contested claim template under Art. 5(3)"
  );
  console.log(`  ✓ AF112 passed: ${res3.verdict} (${res3.eligibleCompensationRange}) [${res3.badge}]`);

  // 5. Test Public Ledger: Live Base Sepolia Receipts vs Fixtures
  console.log("[5/21] Validating Public Disruption Ledger & Live Base Sepolia Receipts...");
  assert(INITIAL_LEDGER.length >= 4, "Ledger must have multiple entries");
  const liveRows = INITIAL_LEDGER.filter((r) => r.badge === "LIVE");
  const fixtureRows = INITIAL_LEDGER.filter((r) => r.badge === "FIXTURE");
  assert(liveRows.length >= 2, "Ledger must contain at least 2 real live Telegraph runs");
  assert(fixtureRows.length >= 2, "Ledger must preserve benchmark fixture rows labeled as FIXTURE");

  for (const liveRow of liveRows) {
    assert(
      liveRow.txHash && (liveRow.txHash.startsWith("0x") || liveRow.network === "solana" || liveRow.txHash.length >= 32),
      "Live row must have valid txHash"
    );
    assert(
      liveRow.basescanUrl && (liveRow.basescanUrl.includes("basescan.org") || liveRow.basescanUrl.includes("solscan.io")),
      "Live row must link to valid explorer (BaseScan or SolScan)"
    );
    assert(liveRow.minerName && liveRow.minerName.length > 0, "Live row must name verified miner");
    assert.strictEqual(liveRow.costUsd, 0.01, "Live row must reflect $0.01 USDC x402 cost");
  }
  console.log(`  ✓ Public Ledger verified: ${liveRows.length} live on-chain receipts + ${fixtureRows.length} benchmark fixtures`);

  // 6. Test Multi-Source Consensus & Discrepancy Handling
  console.log("[6/21] Testing Multi-Source Consensus & Discrepancy Handling...");
  const resDiscrepancy = await verifyFlightDisruption("DISCREPANCY", "2026-11-22", true);
  assert.strictEqual(
    resDiscrepancy.verdict,
    "INSUFFICIENT_EVIDENCE",
    "Discrepancy between Telegraph and NWS must return INSUFFICIENT_EVIDENCE"
  );
  assert.strictEqual(
    resDiscrepancy.recommendation,
    "INSUFFICIENT_DATA",
    "Recommendation must be INSUFFICIENT_DATA"
  );
  assert(
    resDiscrepancy.draftClaimLetter.includes("Telemetry Discrepancy Notice"),
    "Draft claim letter must be a Telemetry Discrepancy Notice"
  );
  console.log(`  ✓ Discrepancy handling passed: ${resDiscrepancy.verdict} (${resDiscrepancy.recommendation})`);

  // 7. Test Miner Abstention & Inconclusive Telemetry Rule (Silence != Clear Weather)
  console.log("[7/21] Testing Miner Abstention & Inconclusive Telemetry Rule (Silence != Clear Weather)...");
  const resAbstain = await verifyFlightDisruption("ABSTAIN", "2026-11-22", true);
  assert.strictEqual(
    resAbstain.verdict,
    "INSUFFICIENT_EVIDENCE",
    "Miner abstention or inconclusive evidence must strictly return INSUFFICIENT_EVIDENCE"
  );
  assert.strictEqual(
    resAbstain.recommendation,
    "INSUFFICIENT_DATA",
    "Recommendation must be INSUFFICIENT_DATA"
  );
  assert.strictEqual(
    resAbstain.eligibleCompensationRange,
    "€0 (Under Review · Insufficient Evidence)",
    "Compensation must remain €0 under review when miner abstains"
  );
  assert(
    resAbstain.verdictRationale.includes("abstained or returned an inconclusive verdict"),
    "Rationale must explicitly explain abstention handling"
  );
  console.log(`  ✓ Miner abstention rule verified: ${resAbstain.verdict} (${resAbstain.eligibleCompensationRange})`);

  // 8. Test Safety Guards: Rate Limiter & Budget Caps
  console.log("[8/21] Testing Anti-Drain Safety Guards (Rate Limiter & Budget Caps)...");
  const overBudgetTest = checkAndRecordBudget(0.10);
  assert.strictEqual(overBudgetTest.allowed, false, "Must reject request exceeding $0.05 per-request cap");
  assert(overBudgetTest.reason.includes("exceeds per-request budget cap"));

  const testIp = "192.168.1.100";
  for (let i = 0; i < 15; i++) {
    const rl = checkRateLimit(testIp);
    assert.strictEqual(rl.allowed, true, `Request ${i + 1} should be allowed`);
  }
  const blockedRl = checkRateLimit(testIp);
  assert.strictEqual(blockedRl.allowed, false, "16th request must be rate-limited");
  assert(blockedRl.reason.includes("Rate limit"));
  console.log("  ✓ Budget guards passed: $0.05 per-request cap & 15 req/min rate limit verified");

  // 9. Test Non-US Departure & Historical Date Fail-Closed Rules
  console.log("[9/21] Testing Non-US Departure & Historical Date Fail-Closed Rules...");
  const resPast = await verifyFlightDisruption("LHR", "2026-11-20", true);
  assert.strictEqual(
    resPast.verdict,
    "INSUFFICIENT_EVIDENCE",
    "Non-US departure with past date must fail closed to INSUFFICIENT_EVIDENCE"
  );
  assert(
    resPast.eligibleCompensationRange.includes("Insufficient Historical Telemetry"),
    "Compensation must note insufficient historical telemetry"
  );
  assert(
    resPast.verdictRationale.includes("in the past"),
    "Rationale must note that historical weather cannot be verified on live miners"
  );
  console.log(`  ✓ Historical non-US fail-closed verified: ${resPast.verdict} (${resPast.eligibleCompensationRange})`);

  // 10. Test Conflict Rule (disrupted=true vs clear VFR >=5SM METAR) + Base/Solana Parity
  console.log("[10/21] Testing Conflict Rule & Base/Solana Parity (disrupted=true vs VFR 10SM METAR)...");
  const { formatClaimReport } = await import("../lib/telegram-bot");
  const todayStr = new Date().toISOString().split("T")[0];
  const mockedDisruptedNode = {
    miner_id: "302",
    miner_name: "ChainSight — Universal Intelligence & Data Oracle",
    intent: "TRAVEL_DISRUPTION_GENERAL",
    cost_usd: 0.01,
    signal_hash: "0xmocksignaldisrupted",
    result: {
      route_or_flight: "JFK",
      disrupted: true,
      status: "Delayed",
      delay_minutes: null,
      reason: "Ongoing severe thunderstorms in the New York area are causing runway closures at JFK Airport.",
    },
  };
  const vfrClearMetar = {
    source: "aviationweather.gov (FAA / NOAA Station Feeds)",
    status: "CONSISTENT" as const,
    departureFltCat: "VFR",
    arrivalFltCat: "VFR",
    departureVisibSm: 10,
    departureWxString: "",
    departureRawOb: "METAR KJFK 300651Z 17014KT 10SM BKN095 BKN110 OVC200 14/12 A2983 RMK RAB45",
    arrivalRawOb: "METAR EGLL 300720Z 20009KT 9999 NCD 09/09 Q1023",
    details: "Secondary METAR verification: KJFK [VFR] · EGLL [VFR].",
    confidence: 0.98,
  };
  const ifrHazardMetar = {
    source: "aviationweather.gov (FAA / NOAA Station Feeds)",
    status: "CONSISTENT" as const,
    departureFltCat: "IFR",
    arrivalFltCat: "VFR",
    departureVisibSm: 2,
    departureWxString: "+TSRA",
    departureRawOb: "METAR KJFK 300651Z 17025G35KT 2SM +TSRA OVC008 14/12 A2960",
    arrivalRawOb: "METAR EGLL 300720Z 20009KT 9999 NCD 09/09 Q1023",
    details: "Secondary METAR verification: KJFK [IFR +TSRA] · EGLL [VFR].",
    confidence: 0.98,
  };

  const baseConflict = await verifyFlightDisruption("JFK", todayStr, false, 15, true, "base", mockedDisruptedNode, vfrClearMetar);
  const solConflict = await verifyFlightDisruption("JFK", todayStr, false, 15, true, "solana", mockedDisruptedNode, vfrClearMetar);
  assert.strictEqual(baseConflict.verdict, "INSUFFICIENT_EVIDENCE", "Conflict with VFR 10SM METAR must return INSUFFICIENT_EVIDENCE");
  assert.strictEqual(solConflict.verdict, baseConflict.verdict, "Solana and Base must produce identical conflict verdict");
  assert.strictEqual(
    baseConflict.recommendationText,
    "Purchased answer reports a disruption, but the METAR shows normal conditions. Conflict, not treated as evidence either way."
  );
  assert.strictEqual(solConflict.recommendationText, baseConflict.recommendationText, "Solana conflict text must match Base");
  assert(Boolean(baseConflict.receipt?.txHash) && Boolean(solConflict.receipt?.txHash), "Conflict result must still include receipt");
  assert(!baseConflict.eligibleCompensationRange.includes("€") && !baseConflict.eligibleCompensationRange.includes("£"), "Airport conflict must hide compensation range");
  const botConflictMsg = formatClaimReport(baseConflict);
  assert(botConflictMsg.includes("Conflict, not treated as evidence either way"), "Bot conflict message must include conflict notice");
  assert(botConflictMsg.includes("Purchased from Telegraph (ChainSight — Universal Intelligence & Data Oracle 302):"), "Bot conflict must show purchased block");
  assert(!/free|aviationweather\.gov/i.test(botConflictMsg), "Telegram bot must use Telegraph only with no Free or aviationweather.gov wording");
  console.log(`  ✓ Conflict rule & parity passed: Base=${baseConflict.verdict}, Solana=${solConflict.verdict}`);

  // 11. Test Abstain Rule (disrupted=null / unable to determine) + Base/Solana Parity
  console.log("[11/21] Testing Abstain Rule & Base/Solana Parity (disrupted=null / unable to determine)...");
  const mockedAbstainNode = {
    miner_id: "302",
    miner_name: "ChainSight — Universal Intelligence & Data Oracle",
    intent: "TRAVEL_DISRUPTION_GENERAL",
    cost_usd: 0.01,
    signal_hash: "0xmocksignalabstain",
    result: {
      route_or_flight: "JFK",
      disrupted: null,
      status: "Unable to determine",
      delay_minutes: null,
      reason: "Current flight-status information for JFK requires live airline or airport feeds, which I don't have access to.",
    },
  };
  const baseAbstain = await verifyFlightDisruption("JFK", todayStr, false, 15, true, "base", mockedAbstainNode, vfrClearMetar);
  const solAbstain = await verifyFlightDisruption("JFK", todayStr, false, 15, true, "solana", mockedAbstainNode, vfrClearMetar);
  assert.strictEqual(baseAbstain.verdict, "INSUFFICIENT_EVIDENCE", "Abstain must return INSUFFICIENT_EVIDENCE");
  assert.strictEqual(solAbstain.verdict, baseAbstain.verdict, "Solana and Base must produce identical abstain verdict");
  assert.strictEqual(
    baseAbstain.recommendationText,
    "METAR shows normal conditions. The purchased miner could not determine airspace status. The miner returned text but no structured disruption field, so SkyClaim does not treat it as a finding."
  );
  assert(!baseAbstain.recommendationText.includes("No adverse conditions reported"), "Abstain must never write No adverse conditions reported");
  assert(!formatClaimReport(solAbstain).includes("No adverse conditions reported"), "Bot abstain must never write No adverse conditions reported");
  assert(formatClaimReport(solAbstain).includes("The purchased miner could not determine airspace status"), "Bot abstain must explain miner could not determine status");
  assert(formatClaimReport(solAbstain).includes("The miner returned text but no structured disruption field, so SkyClaim does not treat it as a finding."), "Bot abstain must include missing-field explanation");
  console.log(`  ✓ Abstain rule & parity passed: Base=${baseAbstain.verdict}, Solana=${solAbstain.verdict}`);

  // 12. Test Confirmed Disruption (disrupted=true + IFR hazard METAR) + Unverified Miner Wording
  console.log("[12/21] Testing Base vs Solana Parity when METAR confirms hazard (IFR +TSRA)...");
  const baseDisrupted = await verifyFlightDisruption("JFK", todayStr, false, 15, true, "base", mockedDisruptedNode, ifrHazardMetar);
  const solDisrupted = await verifyFlightDisruption("JFK", todayStr, false, 15, true, "solana", mockedDisruptedNode, ifrHazardMetar);
  assert.strictEqual(baseDisrupted.verdict, "FAIL_CLOSED_WEATHER", "Base disrupted=true with IFR hazard METAR must return FAIL_CLOSED_WEATHER");
  assert.strictEqual(solDisrupted.verdict, baseDisrupted.verdict, "Solana and Base must produce identical verdict");
  assert.strictEqual(solDisrupted.weather.hasSevereStormAlert, true, "Solana must flag hasSevereStormAlert=true");
  assert(baseDisrupted.recommendationText.includes("Miner reports a disruption (unverified)"), "Non-FAA miner disruption must say 'Miner reports a disruption (unverified)'");
  assert(solDisrupted.recommendationText.includes("Miner reports a disruption (unverified)"), "Solana non-FAA miner disruption must say 'Miner reports a disruption (unverified)'");
  console.log(`  ✓ Confirmed disruption & unverified wording passed: Base=${baseDisrupted.verdict}, Solana=${solDisrupted.verdict}`);

  // 13. Test Airport-Only Evidence Summary (no ELIGIBLE wording or compensation range) on API + Telegram Bot
  console.log("[13/21] Testing Airport-Only Evidence Summary (clear conditions, Base & Solana + Bot)...");
  const mockedClearNode = {
    miner_id: "302",
    miner_name: "ChainSight — Universal Intelligence & Data Oracle",
    intent: "TRAVEL_DISRUPTION_GENERAL",
    cost_usd: 0.01,
    signal_hash: "0xmocksignalclear",
    result: {
      route_or_flight: "ATL",
      disrupted: false,
      status: "On time",
      delay_minutes: 0,
      reason: "Current weather and air-traffic conditions at ATL are normal.",
    },
  };
  const baseClear = await verifyFlightDisruption("ATL", todayStr, false, 15, true, "base", mockedClearNode, vfrClearMetar);
  const solClear = await verifyFlightDisruption("ATL", todayStr, false, 15, true, "solana", mockedClearNode, vfrClearMetar);
  assert.strictEqual(baseClear.verdict, "AIRPORT_EVIDENCE", "Clear airport-only query must return AIRPORT_EVIDENCE");
  assert.strictEqual(solClear.verdict, "AIRPORT_EVIDENCE", "Solana clear airport-only query must also return AIRPORT_EVIDENCE");
  assert(!baseClear.verdict.includes("ELIGIBLE"), "Airport-only verdict must not contain ELIGIBLE");
  assert(!baseClear.eligibleCompensationRange.includes("€") && !baseClear.eligibleCompensationRange.includes("£"), "Clear airport check must hide € / £ compensation range");
  assert(!baseClear.draftClaimLetter.includes("Eligible Compensation"), "Airport-only summary must not include statutory compensation demand text");
  assert(baseClear.draftClaimLetter.includes("Purchased from Telegraph (ChainSight — Universal Intelligence & Data Oracle 302):"), "Airport-only summary must label Purchased from Telegraph block");
  assert(baseClear.draftClaimLetter.includes("Station METAR Cross-Check (aviationweather.gov):"), "Airport-only summary must label Station METAR Cross-Check block");
  assert(!baseClear.draftClaimLetter.includes("Free cross-check"), "Airport-only summary must not contain Free wording");
  assert(baseClear.recommendationText.includes("No adverse conditions reported at ATL"), "Airport-only summary must state no adverse conditions reported");
  const botClearMsg = formatClaimReport(baseClear);
  assert(!botClearMsg.includes("ELIGIBLE FOR STATUTORY"), "Telegram bot airport-only reply must hide ELIGIBLE wording");
  assert(!botClearMsg.includes("Entitlement:"), "Telegram bot airport-only reply must hide Entitlement compensation range");
  assert(!botClearMsg.includes("FAA Airspace & METAR"), "Telegram bot must not combine FAA and METAR under one label");
  assert(botClearMsg.includes("Purchased from Telegraph (ChainSight — Universal Intelligence & Data Oracle 302):"), "Telegram bot must label Purchased from Telegraph block");
  assert(!/free|aviationweather\.gov/i.test(botClearMsg), "Telegram bot must show Telegraph evidence only with no Free or aviationweather.gov line");
  assert(botClearMsg.includes("No adverse conditions reported at ATL"), "Telegram bot airport-only reply must show evidence summary");
  console.log(`  ✓ Airport-only evidence summary passed across Base, Solana, and Telegram bot formatter`);

  // 14. Test Flight Check with disrupted=true + IFR METAR uses unverified miner disruption wording + keeps compensation range
  console.log("[14/21] Testing Flight Check with disrupted=true + IFR METAR wording...");
  const flightDisrupted = await verifyFlightDisruption("BA179", todayStr, false, 15, true, "base", mockedDisruptedNode, ifrHazardMetar);
  assert.strictEqual(flightDisrupted.verdict, "FAIL_CLOSED_WEATHER", "Disrupted flight check with matching IFR METAR must return FAIL_CLOSED_WEATHER");
  assert(flightDisrupted.recommendationText.includes("Miner reports a disruption (unverified)"), "Flight disruption must say 'Miner reports a disruption (unverified)'");
  assert(flightDisrupted.eligibleCompensationRange.includes("£260 – £520"), "Flight check with carrier must preserve statutory range");
  console.log(`  ✓ Live flight disruption wording passed: ${flightDisrupted.verdict}`);

  // 15. Test METAR Hazard Detection (gusts >= 25kt, precip, PRESFR, ceiling < 3000ft, vis < 5SM, TS)
  console.log("[15/21] Testing METAR Hazard Detector when miner says On time...");
  const gustRainPresfrMetar = {
    source: "aviationweather.gov (FAA / NOAA Station Feeds)",
    status: "CONSISTENT" as const,
    departureFltCat: "VFR",
    arrivalFltCat: "VFR",
    departureVisibSm: 6,
    departureWxString: "-RA",
    departureRawOb: "METAR KJFK 300751Z 21023G34KT 6SM -RA FEW046 OVC060 12/09 A2983 RMK PRESFR",
    arrivalRawOb: "METAR EGLL 300750Z 19008KT 9999 FEW026 10/09 Q1023",
    details: "Secondary METAR verification: KJFK [VFR -RA] · EGLL [VFR].",
    confidence: 0.98,
  };
  const hazardResBase = await verifyFlightDisruption("JFK", todayStr, false, 15, true, "base", mockedClearNode, gustRainPresfrMetar);
  const hazardResSol = await verifyFlightDisruption("JFK", todayStr, false, 15, true, "solana", mockedClearNode, gustRainPresfrMetar);
  assert(!hazardResBase.recommendationText.includes("No adverse conditions reported"), "Hazard METAR must never say No adverse conditions reported");
  assert(hazardResBase.recommendationText.startsWith("METAR shows "), "Hazard METAR must start with METAR shows ...");
  assert(hazardResBase.recommendationText.includes("gusts to 34 kt"), "Must detect >= 25kt gusts");
  assert(hazardResBase.recommendationText.includes("light rain"), "Must detect precipitation");
  assert(hazardResBase.recommendationText.includes("PRESFR"), "Must detect PRESFR");
  assert(hazardResBase.recommendationText.includes("The purchased miner reports On time (unverified)."), "Must state miner status is unverified");
  assert.strictEqual(hazardResSol.recommendationText, hazardResBase.recommendationText, "Solana and Base must match on METAR hazard text");
  const botHazard = formatClaimReport(hazardResBase);
  assert(!botHazard.includes("No adverse conditions reported"), "Telegram bot must not say No adverse conditions reported when METAR has hazards");
  assert(botHazard.includes("METAR shows"), "Telegram bot must show METAR hazards");
  const lowCeilVisTsHazards = detectMetarHazards({
    source: "aviationweather.gov",
    status: "CONSISTENT",
    departureFltCat: "IFR",
    departureVisibSm: 3,
    departureWxString: "TSRA",
    departureRawOb: "METAR KORD 300751Z 25018KT 3SM TSRA BKN018 OVC025 10/09 A2970",
    details: "test",
    confidence: 0.98,
  });
  assert(lowCeilVisTsHazards.some((h) => h.includes("thunderstorm")), "Must detect thunderstorm");
  assert(lowCeilVisTsHazards.some((h) => h.includes("visibility 3 SM")), "Must detect visibility < 5 SM");
  assert(lowCeilVisTsHazards.some((h) => h.includes("ceiling 1800 ft")), "Must detect ceiling < 3000 ft");
  console.log("  ✓ METAR hazard detector passed for gusts, precip, PRESFR, visibility, ceiling, and thunderstorm");

  // 16. Test Direct PREFLIGHT (20260828) normalization
  console.log("[16/21] Testing Direct PREFLIGHT (20260828) FAA NAS normalization...");
  const preflightNorm = normalizeDirectPreflightResponse(
    {
      airports: ["JFK"],
      checked_at: "2026-11-30T08:50:01.872Z",
      delay_minutes: 0,
      disrupted: false,
      reason: "No ground stop, ground delay, arrival or departure delay or closure is reported for JFK in the FAA's National Airspace System status (FAA status updated Mon Nov 30 08:49:28 2026 GMT).",
      route_or_flight: "JFK",
      source: "https://nasstatus.faa.gov/",
      status: "Normal operations",
      verdict: "found",
    },
    "JFK",
    "0xtest"
  );
  const preflightCheck = await verifyFlightDisruption("JFK", todayStr, false, 15, true, "base", preflightNorm, vfrClearMetar);
  assert.strictEqual(preflightCheck.receipt?.minerId, "20260828", "Must preserve PREFLIGHT miner ID 20260828");
  assert.strictEqual(preflightCheck.weather.citesFaaData, true, "Must detect FAA data citation from PREFLIGHT");
  assert.strictEqual(preflightCheck.verdict, "AIRPORT_EVIDENCE", "Clear PREFLIGHT + clear VFR METAR must return AIRPORT_EVIDENCE");
  console.log("  ✓ Direct PREFLIGHT (20260828) normalization passed");

  // 17. Test Zero-Config Solana Fixture & Simulated Fallback Never Fabricate Fake Tx Hashes
  console.log("[17/21] Testing Solana Fixture & Simulated Fallback Honest Receipt Boundaries...");
  const solFixture = await verifyFlightDisruption("BA178", "2026-11-22", true, 15, false, "solana");
  assert.strictEqual(solFixture.badge, "FIXTURE", "Solana preset must carry FIXTURE badge");
  assert.strictEqual(solFixture.receipt, undefined, "Solana FIXTURE must not attach fabricated tx receipts");
  assert.strictEqual(solFixture.totalCostUsd, 0, "Solana FIXTURE must cost $0.00");

  const origSolKey = process.env.SOLANA_PRIVATE_KEY;
  delete process.env.SOLANA_PRIVATE_KEY;
  try {
    const solSim = await verifyFlightDisruption("JFK", todayStr, false, 15, true, "solana");
    assert.strictEqual(solSim.badge, "SIMULATED", "Solana zero-config free query must return SIMULATED badge");
    assert.strictEqual(solSim.receipt, undefined, "Solana SIMULATED fallback must never fabricate tx hashes or explorer links");
    assert.strictEqual(solSim.totalCostUsd, 0, "Solana SIMULATED fallback must cost $0.00");
  } finally {
    if (origSolKey !== undefined) process.env.SOLANA_PRIVATE_KEY = origSolKey;
  }
  console.log("  ✓ Solana fixture & simulated receipt boundaries passed");

  // 18. Test Telegram Bot Telegraph-Only Mode (no aviationweather.gov / no Free wording)
  console.log("[18/21] Testing Telegram Bot Telegraph-Only Mode...");
  const tgPreflight = await verifyFlightDisruption("JFK", todayStr, false, 15, true, "base", preflightNorm, undefined, true);
  assert.strictEqual(tgPreflight.verdict, "AIRPORT_EVIDENCE", "Telegraph-only clear PREFLIGHT must return AIRPORT_EVIDENCE");
  assert.strictEqual(tgPreflight.weather.secondaryCrossCheck.source, "Telegraph Protocol Only", "Telegraph-only mode must bypass external METAR fetch");
  const tgReport = formatClaimReport(tgPreflight);
  assert(tgReport.includes("Purchased from Telegraph (PREFLIGHT Infrastructure Signals 20260828):"), "TG report must include Telegraph purchase");
  assert(!/free|aviationweather\.gov/i.test(tgReport), "TG report must contain zero Free or aviationweather.gov text");
  assert(!/free|aviationweather\.gov/i.test(tgPreflight.draftClaimLetter), "TG draft letter must contain zero Free or aviationweather.gov text");
  console.log("  ✓ Telegram bot Telegraph-only mode passed");

  // 19. Test Custom Delay Thresholds (<3h Ineligible, >=4h Full Compensation) & Expanded Non-US Gating
  console.log("[19/21] Testing Custom Arrival Delay Thresholds & Expanded Non-US Airport Gating...");
  const belowThresholdRes = await verifyFlightDisruption("LH401", todayStr, false, 15, true, "base", mockedClearNode, vfrClearMetar, false, 150);
  assert.strictEqual(belowThresholdRes.verdict, "INELIGIBLE", "Flight under 3h delay must be INELIGIBLE");
  assert.strictEqual(belowThresholdRes.totalCostUsd, 0, "Sub-3h flight must spend $0.00");

  const fullStatutoryRes = await verifyFlightDisruption("LH401", todayStr, false, 15, true, "base", mockedClearNode, vfrClearMetar, false, 260);
  assert.strictEqual(fullStatutoryRes.verdict, "ELIGIBLE_FOR_CLAIM", "4h+ clear flight must be ELIGIBLE_FOR_CLAIM");
  assert.strictEqual(fullStatutoryRes.eligibleCompensationRange, "€600", "4h+ long-haul EU261 must grant full €600 without Art. 7(2)(c) 50% discount");

  const nrtBlocked = await verifyFlightDisruption("NRT", todayStr, false, 15, true, "base");
  assert.strictEqual(nrtBlocked.verdict, "INSUFFICIENT_EVIDENCE", "Non-US hub NRT must fail closed");
  assert.strictEqual(nrtBlocked.totalCostUsd, 0, "Non-US hub NRT must spend $0.00");
  console.log("  ✓ Custom delay thresholds & expanded non-US airport gating passed");

  // 20. Test forceDemo=true guarantees zero spend & SIMULATED/FIXTURE badge even for today's date
  console.log("[20/21] Testing forceDemo=true zero-spend sandbox guarantee...");
  const demoCheck = await verifyFlightDisruption("BA178", todayStr, true, 15, false, "base", undefined, undefined, false, 222);
  assert.strictEqual(demoCheck.badge, "FIXTURE", "Preset with forceDemo=true must stay FIXTURE with $0 spent");
  assert.strictEqual(demoCheck.totalCostUsd, 0, "forceDemo=true must spend $0.00");
  const demoCustom = await verifyFlightDisruption("LH401", todayStr, true, 15, false, "base", undefined, undefined, false, 240);
  assert.strictEqual(demoCustom.badge, "SIMULATED", "Custom flight with forceDemo=true must return SIMULATED");
  assert.strictEqual(demoCustom.totalCostUsd, 0, "Custom forceDemo=true must spend $0.00");
  console.log("  ✓ forceDemo=true zero-spend guarantee passed");

  // 21. Test SkyClaim miner #6772 normalization & BA117 LHR->JFK route accuracy
  console.log("[21/21] Testing SkyClaim miner #6772 normalization & BA117 route mapping...");
  const sky6772Norm = normalizeDirectPreflightResponse(
    {
      route_or_flight: "JFK",
      disrupted: false,
      status: "Normal operations",
      delay_minutes: 0,
      reason: "FAA NAS reports normal commercial operations at JFK.",
      sources: ["https://nasstatus.faa.gov/api/airport-status-information"],
    },
    "JFK",
    "0x6772",
    { minerId: "6772", minerName: "SkyClaim FAA NAS & METAR Signal", sourceTag: "skyclaim-faa-metar-v1" }
  );
  const sky6772Check = await verifyFlightDisruption("JFK", todayStr, false, 15, true, "base", sky6772Norm, vfrClearMetar);
  assert.strictEqual(sky6772Check.receipt?.minerId, "6772", "Must preserve SkyClaim miner ID 6772");
  assert.strictEqual(sky6772Check.verdict, "AIRPORT_EVIDENCE", "Clear #6772 + clear VFR METAR must return AIRPORT_EVIDENCE");
  const ba117Check = await verifyFlightDisruption("BA117", todayStr, false, 15, true, "base");
  assert.strictEqual(ba117Check.flight.origin, "LHR", "BA117 must resolve origin LHR (not JFK)");
  assert.strictEqual(ba117Check.flight.destination, "JFK", "BA117 must resolve destination JFK");
  assert.strictEqual(ba117Check.totalCostUsd, 0, "BA117 ex-LHR must block paid query ($0 spent)");
  console.log("  ✓ Miner #6772 normalization & BA117 route mapping passed");

  console.log("\n=== ALL SKYCLAIM ACCEPTANCE TESTS PASSED DETERMINISTICALLY (100% GREEN) ===");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
