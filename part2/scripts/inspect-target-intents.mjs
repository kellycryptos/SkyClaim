const TARGETS = [
  "CRYPTO_PRICE_USD",
  "GAS_PRICE_GENERAL",
  "ONCHAIN_TX_LOOKUP_GENERAL",
  "TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL",
  "CRYPTO_YIELD_RATE_GENERAL",
  "URL_SCAN_VERDICT",
  "URL_SAFE_GENERAL",
  "DNS_RECORD_LOOKUP_GENERAL",
  "IP_GEOLOCATION_GENERAL",
  "AIR_QUALITY_INDEX_GENERAL",
  "STORM_ALERT_GENERAL",
  "MACRO_ECONOMIC_INDICATOR_GENERAL",
  "SANCTIONS_SCREENING_MATCH_GENERAL",
  "B2B_IDENTITY_ENRICHMENT_GENERAL",
  "SPORTS_SCORE_GENERAL",
  "GAME_RESULT_GENERAL",
  "CONTRACT_OBLIGATION_AUDIT_GENERAL",
  "ENTITY_EXTRACTION_GENERAL",
  "TEXT_CLASSIFICATION_GENERAL",
  "WALLET_BALANCE_CHECK_GENERAL",
];

const [intentsRes, minersRes] = await Promise.all([
  fetch("https://devnode.telegraphprotocol.com/engine/v1/intents").then((r) => r.json()),
  fetch("https://devnode.telegraphprotocol.com/engine/v1/miners").then((r) => r.json()).catch(() => ({ miners: [] })),
]);

const byId = new Map((intentsRes.intents || []).map((x) => [x.intent_id, x]));
for (const id of TARGETS) {
  const it = byId.get(id);
  if (!it) {
    console.log(`MISSING: ${id}`);
    continue;
  }
  console.log(`\n=== ${id} (${it.miner_count} miners, class=${it.class}, family=${it.family}) ===`);
  console.log("DESC:", it.description);
  const matchingMiners = (minersRes.miners || []).filter((m) =>
    (m.supported_intents || m.intents || []).includes(id)
  );
  console.log("Sample miners:", matchingMiners.slice(0, 3).map((m) => ({
    id: m.registration_id || m.id,
    name: m.name,
    params: m.params || m.input_params || m.endpoints?.[0]?.params,
  })));
}
