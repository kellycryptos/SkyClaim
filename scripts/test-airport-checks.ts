import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());

import { verifyFlightDisruption } from "../lib/skyclaim-consensus";

async function main() {
  console.log("=== Testing JFK Airspace Check ===");
  const jfk = await verifyFlightDisruption("JFK", new Date().toISOString().split("T")[0], false, 15, false, "base");
  console.log("Verdict:", jfk.verdict);
  console.log("Recommendation:", jfk.recommendation);
  console.log("RecommendationText:", jfk.recommendationText);
  console.log("FlightNumber:", jfk.flight.flightNumber);
  console.log("Carrier:", jfk.flight.carrier);
  console.log("DelayMinutes:", jfk.flight.arrivalDelayMinutes);
  console.log("CostUSD:", jfk.totalCostUsd);
  console.log("Badge:", jfk.badge);
  console.log("TxHash:", jfk.receipt?.txHash);
  console.log("DepartureWeather:", jfk.weather.departureWeather);
  console.log("ArrivalWeather:", jfk.weather.arrivalWeather);

  console.log("\n=== Testing LHR Airspace Check ===");
  const lhr = await verifyFlightDisruption("LHR", new Date().toISOString().split("T")[0], false, 15, false, "base");
  console.log("Verdict:", lhr.verdict);
  console.log("Recommendation:", lhr.recommendation);
  console.log("RecommendationText:", lhr.recommendationText);
  console.log("FlightNumber:", lhr.flight.flightNumber);
  console.log("Carrier:", lhr.flight.carrier);
  console.log("DelayMinutes:", lhr.flight.arrivalDelayMinutes);
  console.log("CostUSD:", lhr.totalCostUsd);
  console.log("Badge:", lhr.badge);
  console.log("BadgeNote:", lhr.badgeNote);
}

main().catch(console.error);
