"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  AlertTriangle,
  XCircle,
  ExternalLink,
  ChevronDown,
  Copy,
  Check,
  Download,
  Info,
} from "lucide-react";
import type { SkyClaimResult } from "@/lib/skyclaim-types";
import { getExactMinerReturnedText } from "@/lib/skyclaim-consensus";

interface BoardingPassCardProps {
  claim: SkyClaimResult;
  onCopyLetter: () => void;
  onDownloadPackage: () => void;
  onUpdateLetter?: (nextLetter: string) => void;
  letterCopied: boolean;
}

export function BoardingPassCard({
  claim,
  onCopyLetter,
  onDownloadPackage,
  onUpdateLetter,
  letterCopied,
}: BoardingPassCardProps) {
  const [showRawJson, setShowRawJson] = useState(false);
  const [jsonCopied, setJsonCopied] = useState(false);
  const [proofLoading, setProofLoading] = useState(false);
  const [proofResult, setProofResult] = useState<{
    errorCount: number;
    correctedText: string;
    summary: string;
    applied?: boolean;
  } | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveResult, setArchiveResult] = useState<{
    location: string;
    date: string;
    condition: string;
    summary: string;
  } | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);
  const isHistoricalHold =
    claim.verdict === "INSUFFICIENT_EVIDENCE" &&
    Boolean(claim.flight.flightDate && /^\d{4}-\d{2}-\d{2}$/.test(claim.flight.flightDate) && claim.flight.flightDate < todayIso);

  const runProofread = async () => {
    const letter = claim.draftClaimLetter || claim.caseCopy;
    if (!letter) return;
    setProofLoading(true);
    setProofError(null);
    setProofResult(null);
    try {
      const res = await fetch("/api/claim/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "proofread", text: letter }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setProofError(data?.error || "Proofreader unavailable.");
        return;
      }
      setProofResult({
        errorCount: Number(data.errorCount || 0),
        correctedText: String(data.correctedText || letter),
        summary: String(data.summary || ""),
      });
    } catch {
      setProofError("Proofreader unavailable.");
    } finally {
      setProofLoading(false);
    }
  };

  const applyProofFixes = () => {
    if (!proofResult || !onUpdateLetter) return;
    onUpdateLetter(proofResult.correctedText);
    setProofResult({ ...proofResult, errorCount: 0, applied: true });
  };

  const runArchiveWeather = async () => {
    const airport = claim.flight.origin;
    const date = claim.flight.flightDate;
    if (!airport || !date) return;
    setArchiveLoading(true);
    setArchiveError(null);
    try {
      const res = await fetch("/api/claim/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive-weather", location: airport, date }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setArchiveError(data?.error || "Archive unavailable.");
        return;
      }
      setArchiveResult({
        location: String(data.location || airport),
        date: String(data.date || date),
        condition: String(data.condition || ""),
        summary: String(data.summary || ""),
      });
    } catch {
      setArchiveError("Archive unavailable.");
    } finally {
      setArchiveLoading(false);
    }
  };

  const isAirportCheck =
    claim.verdict === "AIRPORT_EVIDENCE" ||
    claim.flight.delayCategory === "AIRPORT_CHECK";
  const isEligible = !isAirportCheck && claim.verdict === "ELIGIBLE_FOR_CLAIM";
  const isContested = claim.verdict === "FAIL_CLOSED_WEATHER";
  const isIneligible = claim.verdict === "INELIGIBLE";
  const isEvidenceClear = isAirportCheck && claim.verdict === "AIRPORT_EVIDENCE";

  // Map verdict to canonical stamps
  const stamp = isAirportCheck
    ? isContested
      ? "DISRUPTED"
      : claim.verdict === "INSUFFICIENT_EVIDENCE"
      ? "HOLD"
      : "CHECKED"
    : isEligible
    ? "CLEARED"
    : isIneligible
    ? "DENIED"
    : "HOLD";

  const stampColor = isEligible || isEvidenceClear
    ? "border-[#34D399] text-[#34D399] bg-[#34D399]/10 shadow-[#34D399]/10"
    : isIneligible
    ? "border-[#F87171] text-[#F87171] bg-[#F87171]/10 shadow-[#F87171]/10"
    : "border-[#FBBF24] text-[#FBBF24] bg-[#FBBF24]/10 shadow-[#FBBF24]/10";

  // Format one-line reason
  const oneLineReason = isAirportCheck
    ? claim.recommendationText
    : isEligible
    ? claim.weather?.metarHazards && claim.weather.metarHazards.length > 0
      ? claim.recommendationText
      : claim.badge === "FIXTURE"
      ? "Clear departure corridor verified in fixture telemetry"
      : "No adverse weather at departure in the contemporaneous METAR"
    : isIneligible
    ? claim.flight.operatingCarrierExclusionReason ||
      (claim.flight.arrivalDelayMinutes < 180
        ? "Arrival delay is under the 3-hour statutory threshold"
        : "Non-EU operating carrier on US departure (excluded under EU261 Art. 3(1)(b))")
    : claim.badge === "LIVE"
    ? claim.weather?.isConflict
      ? "Purchased answer reports a disruption, but the METAR shows normal conditions. Conflict, not treated as evidence either way."
      : claim.verdict === "INSUFFICIENT_EVIDENCE"
      ? claim.recommendationText
      : claim.weather?.citesFaaData
      ? "FAA or weather disruption reported · Art. 5(3) extraordinary circumstances risk"
      : "Miner reports a disruption (unverified) · Art. 5(3) extraordinary circumstances risk"
    : "Departure storm alert flagged · Art. 5(3) extraordinary circumstances risk";

  const isSolana =
    claim.receipt?.network === "solana" ||
    claim.accounting?.settlementChain?.toLowerCase().includes("solana");

  const explorerUrl = claim.receipt?.explorerUrl || claim.receipt?.basescanUrl;
  const isLive = claim.badge === "LIVE" && Boolean(claim.receipt?.txHash);
  const isBlockedPrePayment =
    !claim.receipt &&
    claim.totalCostUsd === 0 &&
    claim.verdict === "INSUFFICIENT_EVIDENCE" &&
    Boolean(claim.badgeNote?.toLowerCase().includes("blocked before payment"));
  const isSimulated = claim.badge === "SIMULATED";

  const formatMinerLabel = (name?: string, id?: string) => {
    const cleanName = (name || "SkyClaim FAA NAS & METAR Signal").trim();
    const cleanId = (id || "").trim();
    if (!cleanId) return cleanName;
    if (cleanName.includes(cleanId)) return cleanName;
    return `${cleanName} (${cleanId})`;
  };

  const copyPayload = () => {
    if (!claim.receipt) return;
    const jsonStr = claim.receipt.rawReceiptJson || JSON.stringify(claim.receipt, null, 2);
    navigator.clipboard.writeText(jsonStr);
    setJsonCopied(true);
    setTimeout(() => setJsonCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* ── BOARDING PASS CONTAINER ── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full rounded-3xl bg-[#0A0F1F] border border-white/[0.12] shadow-2xl overflow-hidden"
      >
        {/* Top Boarding Pass Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3.5 border-b border-white/[0.08] bg-white/[0.02]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-mono font-bold tracking-widest uppercase text-cyan-400 flex items-center gap-2 whitespace-nowrap">
              <span className="h-2 w-2 rounded-full bg-cyan-400" />
              SKYCLAIM BOARDING PASS
            </span>
            <span className="text-[11px] font-mono text-slate-500 hidden sm:inline whitespace-nowrap">
              PASSENGER DISRUPTION EVIDENCE
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
              {claim.flight.flightDate || "22 NOV 2026"}
            </span>
            {isLive ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#34D399]/15 text-[#34D399] border border-[#34D399]/30 flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-[#34D399] animate-pulse" />
                LIVE
              </span>
            ) : isBlockedPrePayment ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap">
                BLOCKED ($0)
              </span>
            ) : isSimulated ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap">
                SIMULATED
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-white/[0.06] text-slate-400 border border-white/[0.1] whitespace-nowrap">
                FIXTURE
              </span>
            )}
          </div>
        </div>

        {/* Boarding Pass Body: 2-Column with Perforated Divider */}
        <div className="grid grid-cols-1 lg:grid-cols-12 relative">
          {/* Left Column: Route, Flight, Times, Delay (7 cols) */}
          <div className="lg:col-span-7 p-6 sm:p-8 space-y-6">
            {/* Route & Airport Display */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-3xl sm:text-4xl font-extrabold font-mono text-white tracking-tight">
                  {claim.flight.origin || "JFK"}
                </div>
                <div className="text-xs text-slate-400 font-mono mt-0.5">
                  {claim.flight.origin === "JFK"
                    ? "New York JFK"
                    : claim.flight.origin === "ORD"
                    ? "Chicago O'Hare"
                    : claim.flight.origin}
                </div>
                <div className="text-[11px] font-mono text-slate-500 mt-1">
                  SCHED: {claim.flight.scheduledDeparture || "18:00 EST"}
                </div>
              </div>

              {/* Center Plane / Flight Code */}
              <div className="flex flex-col items-center px-4">
                <div className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/60 border border-cyan-500/30 px-3 py-1 rounded-full mb-1">
                  {claim.flight.flightNumber}
                </div>
                <div className="w-24 sm:w-32 border-t-2 border-dashed border-white/[0.15] relative my-1">
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-cyan-400 text-sm">
                    ✈
                  </span>
                </div>
                <div className="text-[10px] font-mono text-slate-500 mt-1">
                  {isAirportCheck ? "AIRSPACE ONLY" : `${(claim.flight.distanceKm || 0).toLocaleString()} KM`}
                </div>
              </div>

              <div className="text-right">
                <div className="text-3xl sm:text-4xl font-extrabold font-mono text-white tracking-tight">
                  {claim.flight.destination || "LHR"}
                </div>
                <div className="text-xs text-slate-400 font-mono mt-0.5">
                  {claim.flight.destination === "LHR"
                    ? "London Heathrow"
                    : claim.flight.destination === "CDG"
                    ? "Paris Charles de Gaulle"
                    : claim.flight.destination}
                </div>
                <div className="text-[11px] font-mono text-slate-500 mt-1">
                  SCHED: {claim.flight.scheduledArrival || "06:15 UTC"}
                </div>
              </div>
            </div>

            {/* Flight Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-white/[0.08]">
              <div className="space-y-0.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                  Operating Metal
                </span>
                <p className="text-xs font-mono font-semibold text-slate-200 truncate">
                  {claim.flight.operatingCarrier || claim.flight.carrier}
                </p>
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                  Delay Category
                </span>
                <p className="text-xs font-mono font-semibold text-slate-200">
                  {claim.flight.delayCategory === "AIRPORT_CHECK"
                    ? "Airspace Check"
                    : claim.flight.delayCategory === "ON_TIME"
                    ? "Below 3h Threshold"
                    : claim.flight.delayCategory === "WEATHER_IMPACTED"
                    ? "Weather Defense"
                    : "Mechanical / Operational"}
                </p>
              </div>

              <div className="space-y-0.5 col-span-2 sm:col-span-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                  Arrival Delay
                </span>
                <p
                  className={`text-xs font-mono font-bold tabular-nums ${
                    isEligible
                      ? "text-[#34D399]"
                      : isIneligible
                      ? "text-[#F87171]"
                      : "text-[#FBBF24]"
                  }`}
                >
                  {isAirportCheck
                    ? "N/A"
                    : `+${Math.floor((claim.flight.arrivalDelayMinutes || 0) / 60)}h ${((claim.flight.arrivalDelayMinutes || 0) % 60)
                        .toString()
                        .padStart(2, "0")}m`}
                </p>
              </div>
            </div>
          </div>

          {/* Perforated Divider (Hidden on mobile, vertical on desktop) */}
          <div className="hidden lg:flex lg:col-span-1 flex-col items-center justify-between py-6 relative">
            {/* Top Cutout Notch */}
            <div className="w-5 h-5 rounded-full bg-[#0B1226] border border-white/[0.12] -mt-8" />
            {/* Dashed Vertical Perforation */}
            <div className="w-px h-full border-r-2 border-dashed border-white/[0.12]" />
            {/* Bottom Cutout Notch */}
            <div className="w-5 h-5 rounded-full bg-[#0B1226] border border-white/[0.12] -mb-8" />
          </div>

          {/* Mobile Horizontal Perforation Divider */}
          <div className="lg:hidden flex items-center justify-between px-2 relative my-2">
            <div className="w-5 h-5 rounded-full bg-[#0B1226] border border-white/[0.12] -ml-5" />
            <div className="w-full border-t-2 border-dashed border-white/[0.12]" />
            <div className="w-5 h-5 rounded-full bg-[#0B1226] border border-white/[0.12] -mr-5" />
          </div>

          {/* Right Column: Large Verdict Stamp, Compensation & Barcode (4 cols) */}
          <div className="lg:col-span-4 p-6 sm:p-8 flex flex-col justify-between bg-white/[0.015] space-y-6">
            <div className="space-y-4">
              {/* Verdict Stamp */}
              <div className="flex flex-col items-start sm:items-center lg:items-start">
                <div
                  className={`inline-block px-5 py-2.5 rounded-xl border-2 font-mono font-extrabold text-2xl sm:text-3xl tracking-widest uppercase shadow-lg select-none -rotate-2 ${stampColor}`}
                >
                  {stamp}
                </div>
                <p className="text-xs text-slate-300 font-mono mt-3 leading-relaxed">
                  {oneLineReason}
                </p>
              </div>

              {/* Compensation Amount (Hidden on airport-only evidence checks) */}
              {isAirportCheck ? (
                <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Airport Evidence Summary
                  </div>
                  <div className="text-sm font-bold font-mono text-white leading-snug">
                    {claim.verdict === "INSUFFICIENT_EVIDENCE"
                      ? claim.recommendationText
                      : isContested
                      ? claim.weather?.citesFaaData
                        ? `FAA or weather disruption reported at ${claim.flight.origin}`
                        : `Miner reports a disruption (unverified) at ${claim.flight.origin}`
                      : claim.weather?.metarHazards && claim.weather.metarHazards.length > 0
                      ? claim.recommendationText
                      : `No adverse conditions reported at ${claim.flight.origin}`}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    Checked {claim.timestamp ? claim.timestamp.replace("T", " ").slice(0, 19) + " UTC" : claim.flight.flightDate} · Enter flight &amp; delay for eligibility
                  </div>
                </div>
              ) : (
                <div className="pt-2 border-t border-white/[0.08] space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    {claim.statutoryRegulation === "UK261"
                      ? "UK261 Statutory Claim (GBP)"
                      : "EU261 Statutory Claim (EUR)"}
                  </div>
                  <div className="text-3xl sm:text-4xl font-extrabold font-mono text-white tracking-tight tabular-nums">
                    {claim.eligibleCompensationRange}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {isEligible
                      ? "Statutory Payout (Art. 7)"
                      : isIneligible
                      ? "$0 spent · Telemetry bypassed"
                      : "Subject to Art. 5(3) airline defense"}
                  </div>
                </div>
              )}
            </div>

            {/* Decorative Barcode Stub */}
            <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between">
              <div className="space-y-1">
                <div className="flex gap-0.5 items-end h-6 opacity-60">
                  <div className="w-1 h-full bg-white" />
                  <div className="w-0.5 h-full bg-white" />
                  <div className="w-1.5 h-full bg-white" />
                  <div className="w-0.5 h-full bg-white" />
                  <div className="w-1 h-full bg-white" />
                  <div className="w-2 h-full bg-white" />
                  <div className="w-0.5 h-full bg-white" />
                  <div className="w-1 h-full bg-white" />
                  <div className="w-0.5 h-full bg-white" />
                  <div className="w-1.5 h-full bg-white" />
                  <div className="w-1 h-full bg-white" />
                  <div className="w-0.5 h-full bg-white" />
                  <div className="w-2 h-full bg-white" />
                  <div className="w-1 h-full bg-white" />
                </div>
                <span className="text-[9px] font-mono text-slate-500 block">
                  {claim.claimId || `SKY-${claim.flight.flightNumber}-2026`}
                </span>
              </div>

              <span className="text-[10px] font-mono text-slate-400 uppercase">
                {claim.statutoryRegulation || "EU261"}
              </span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── EVIDENCE STRIP UNDER CARD ── */}
      <div className="rounded-2xl bg-[#0A0F1F] border border-white/[0.08] p-4 sm:p-5 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-xs font-mono font-semibold text-white uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-cyan-400" />
              Cryptographic Proof &amp; Verification Evidence
            </span>

            {isLive ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#34D399]/15 text-[#34D399] border border-[#34D399]/30 flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#34D399] animate-pulse" />
                LIVE ON-CHAIN
              </span>
            ) : isBlockedPrePayment ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                PRE-PAYMENT GUARD
              </span>
            ) : isSimulated ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                SIMULATED SANDBOX
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-white/[0.05] text-slate-400 border border-white/[0.08]">
                BENCHMARK FIXTURE
              </span>
            )}
          </div>

          <div className="text-[11px] font-mono text-slate-400">
            {isLive
              ? isSolana
                ? "Settled via Solana SVM x402 (~145ms)"
                : "Settled via Base Sepolia x402 ($0.01 USDC)"
              : isSimulated
              ? "Zero-cost simulated fallback · No on-chain spend"
              : "Zero-cost offline fixture · No on-chain spend"}
          </div>
        </div>

        {/* Evidence Metadata Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 text-xs font-mono">
          <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.04]">
            <span className="text-[10px] text-slate-500 uppercase block">Source</span>
            <span className="text-white font-medium truncate block mt-0.5">
              {claim.weather?.sourceAuthority || "Telegraph Consensus"}
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.04]">
            <span className="text-[10px] text-slate-500 uppercase block">Miner ID</span>
            <span className="text-white font-medium truncate block mt-0.5" title={claim.receipt ? formatMinerLabel(claim.receipt.minerName, claim.receipt.minerId) : "SkyClaim FAA NAS & METAR Signal (6772)"}>
              {claim.receipt ? formatMinerLabel(claim.receipt.minerName, claim.receipt.minerId) : "SkyClaim (6772)"}
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.04]">
            <span className="text-[10px] text-slate-500 uppercase block">Protocol Cost</span>
            <span className="text-[#34D399] font-medium block mt-0.5">
              {isLive ? `$${(claim.totalCostUsd || 0.01).toFixed(2)} USDC` : isSimulated ? "$0.00 (Simulated)" : "$0.00 (Fixture)"}
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.04]">
            <span className="text-[10px] text-slate-500 uppercase block">Chain</span>
            <span
              className={`font-medium block mt-0.5 ${
                isSolana ? "text-[#14F195]" : "text-cyan-400"
              }`}
            >
              {isSolana ? "Solana Devnet" : "Base Sepolia (84532)"}
            </span>
          </div>
        </div>

        {/* Signal Hash & Explorer Link */}
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono">
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider shrink-0">
              {isLive ? (isSolana ? "Signature:" : "Tx Hash:") : "Signal:"}
            </span>
            <span className="text-cyan-400 truncate select-all min-w-0">
              {isLive
                ? claim.receipt?.txHash || "0x84ab1cc501a8b125202e524ca4cae7dff02b7a112b95a9caf7ff3dda517b8145"
                : claim.receipt?.signalHash || "None ($0.00 spent · no on-chain tx)"}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isLive && explorerUrl && (
              <a
                href={explorerUrl}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  isSolana
                    ? "bg-[#14F195]/15 hover:bg-[#14F195]/25 text-[#14F195] border border-[#14F195]/30"
                    : "bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30"
                }`}
              >
                <span>{isSolana ? "Solscan" : "BaseScan"}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}

            <button
              onClick={() => setShowRawJson(!showRawJson)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 border border-white/[0.08] text-xs font-medium transition cursor-pointer"
            >
              <span>{showRawJson ? "Hide Evidence" : "View Evidence"}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showRawJson ? "rotate-180" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Split Evidence Blocks (Telegraph Primary + METAR Cross-Check) */}
        {claim.weather && claim.weather.sourceAuthority !== "N/A" && (
          <div className="mt-3 pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            <div className="rounded-xl bg-[#070B14] border border-white/[0.06] p-3.5 space-y-1">
              <div className="text-[10px] text-cyan-400 font-semibold">
                {claim.receipt
                  ? `Purchased from Telegraph (${formatMinerLabel(claim.receipt.minerName, claim.receipt.minerId)})`
                  : claim.verdict === "INELIGIBLE"
                  ? "Telemetry Bypassed ($0.00 spent)"
                  : claim.badge === "FIXTURE"
                  ? "Benchmark Fixture Telemetry ($0.00 spent)"
                  : "Telegraph Guard / Simulated ($0.00 spent)"}
              </div>
              <div className="text-slate-200 leading-relaxed break-words">
                {!claim.receipt && claim.verdict === "INELIGIBLE"
                  ? "Not queried — eligibility excluded before paid telemetry lookup."
                  : getExactMinerReturnedText(claim.receipt, claim.weather?.departureWeather)}
              </div>
            </div>

            <div className="rounded-xl bg-[#070B14] border border-white/[0.06] p-3.5 space-y-1">
              <div className="text-[10px] text-slate-400 font-semibold">
                Station METAR Cross-Check (aviationweather.gov)
              </div>
              <div className="text-slate-200 leading-relaxed break-words">
                {claim.weather?.secondaryCrossCheck?.departureRawOb ||
                  claim.weather?.secondaryCrossCheck?.details ||
                  "N/A"}
              </div>
            </div>
          </div>
        )}

        {/* Expandable Evidence Payload */}
        <AnimatePresence>
          {showRawJson && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-xl bg-[#070B14] border border-white/[0.06] p-3 text-xs font-mono space-y-2 overflow-hidden mt-3"
            >
              <div className="flex items-center justify-between text-[10px] text-slate-400 border-b border-white/[0.06] pb-1.5">
                <span>Cryptographic Telemetry Payload</span>
                <button
                  onClick={copyPayload}
                  className="text-cyan-400 hover:text-cyan-300 cursor-pointer"
                >
                  {jsonCopied ? "Copied!" : "Copy Payload"}
                </button>
              </div>
              <pre className="text-slate-300 overflow-x-auto max-h-48 text-[11px] leading-relaxed p-1">
                {claim.receipt?.rawReceiptJson || JSON.stringify(claim.receipt || claim.weather, null, 2)}
              </pre>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── ACTION FOOTER / HONESTY EXPLANATION ── */}
      {isAirportCheck ? (
        /* AIRPORT-ONLY CHECK: Evidence summary only (no eligibility or compensation range) */
        <div className="rounded-2xl bg-[#0A0F1F] border border-cyan-500/20 p-5 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-mono font-semibold text-white flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${isContested ? "bg-[#FBBF24]" : "bg-[#34D399]"}`} />
                <span>Airport Evidence Record ({claim.flight.origin})</span>
              </h4>
              <p className="text-xs text-slate-400 font-sans mt-0.5">
                {claim.verdict === "INSUFFICIENT_EVIDENCE"
                  ? claim.recommendationText
                  : isContested
                  ? `${claim.weather?.citesFaaData ? "FAA or weather disruption reported." : "Miner reports a disruption (unverified)."} Enter a flight code and arrival delay to evaluate EU261/UK261 eligibility.`
                  : claim.weather?.metarHazards && claim.weather.metarHazards.length > 0
                  ? `${claim.recommendationText} Enter a flight code and arrival delay to evaluate EU261/UK261 eligibility.`
                  : `No adverse conditions reported at ${claim.flight.origin}. Enter a flight code and arrival delay to evaluate EU261/UK261 eligibility.`}
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                onClick={onCopyLetter}
                className="flex items-center gap-1.5 py-2 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-semibold text-white transition cursor-pointer"
              >
                {letterCopied ? (
                  <>
                    <Check className="h-4 w-4 text-[#34D399]" />
                    <span className="text-[#34D399]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-slate-400" />
                    <span>Copy Evidence</span>
                  </>
                )}
              </button>

              <button
                onClick={onDownloadPackage}
                className="flex items-center gap-1.5 py-2 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-black font-semibold text-xs transition shadow-lg shadow-cyan-600/30 cursor-pointer"
              >
                <Download className="h-4 w-4 text-black" />
                <span>Download Evidence</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            <div className="rounded-xl bg-[#070B14] border border-white/[0.06] p-3.5 space-y-1">
              <div className="text-[10px] text-cyan-400 font-semibold">
                {claim.receipt
                  ? `Purchased from Telegraph (${formatMinerLabel(claim.receipt.minerName, claim.receipt.minerId)})`
                  : "Purchased from Telegraph (None — blocked before payment)"}
              </div>
              <div className="text-slate-200 leading-relaxed">
                {getExactMinerReturnedText(claim.receipt, claim.weather?.departureWeather)}
              </div>
            </div>

            <div className="rounded-xl bg-[#070B14] border border-white/[0.06] p-3.5 space-y-1">
              <div className="text-[10px] text-slate-400 font-semibold">
                Station METAR Cross-Check (aviationweather.gov)
              </div>
              <div className="text-slate-200 leading-relaxed break-words">
                {claim.weather?.secondaryCrossCheck?.departureRawOb ||
                  claim.weather?.secondaryCrossCheck?.details ||
                  "N/A"}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#070B14] border border-white/[0.06] p-4 text-xs font-mono text-slate-300 max-h-56 overflow-y-auto whitespace-pre-wrap leading-relaxed">
            {claim.draftClaimLetter || claim.verdictRationale}
          </div>
        </div>
      ) : isEligible ? (
        /* CLEARED FLIGHT: Show Copy Claim Letter & Download Package */
        <div className="rounded-2xl bg-[#0A0F1F] border border-[#34D399]/20 p-5 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-mono font-semibold text-white flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                <span>Statutory Claim Letter Ready to Send</span>
              </h4>
              <p className="text-xs text-slate-400 font-sans mt-0.5">
                Eligible under UK261 / EU261 Article 7. Carrier weather defense refuted by verified corridor telemetry.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={runProofread}
                disabled={proofLoading}
                className="flex items-center gap-1.5 py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-mono text-slate-300 transition cursor-pointer disabled:opacity-50"
              >
                <span>
                  {proofLoading
                    ? "Checking..."
                    : proofResult?.applied
                    ? "Fixed (#7812)"
                    : proofResult
                    ? proofResult.errorCount === 0
                      ? "Clean (#7812)"
                      : `${proofResult.errorCount} fix${proofResult.errorCount === 1 ? "" : "es"}`
                    : "Proofread"}
                </span>
              </button>

              {proofResult && proofResult.errorCount > 0 && onUpdateLetter && (
                <button
                  onClick={applyProofFixes}
                  className="py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-mono font-semibold text-emerald-300 transition cursor-pointer"
                >
                  Apply
                </button>
              )}

              <button
                onClick={onCopyLetter}
                className="flex items-center gap-1.5 py-2 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-semibold text-white transition cursor-pointer"
              >
                {letterCopied ? (
                  <>
                    <Check className="h-4 w-4 text-[#34D399]" />
                    <span className="text-[#34D399]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-slate-400" />
                    <span>Copy Claim Letter</span>
                  </>
                )}
              </button>

              <button
                onClick={onDownloadPackage}
                className="flex items-center gap-1.5 py-2 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-black font-semibold text-xs transition shadow-lg shadow-cyan-600/30 cursor-pointer"
              >
                <Download className="h-4 w-4 text-black" />
                <span>Download Package</span>
              </button>
            </div>
          </div>

          {proofError && (
            <div className="text-[11px] font-mono text-amber-300">{proofError}</div>
          )}

          {/* Letter preview */}
          <div className="rounded-xl bg-[#070B14] border border-white/[0.06] p-4 text-xs font-mono text-slate-300 max-h-56 overflow-y-auto whitespace-pre-wrap leading-relaxed">
            {claim.draftClaimLetter || claim.caseCopy}
          </div>
        </div>
      ) : isIneligible ? (
        /* DENIED FLIGHT: Honest Explanation of Ineligibility */
        <div className="rounded-2xl bg-[#0A0F1F] border border-[#F87171]/20 p-5 shadow-xl space-y-3">
          <div className="flex items-start gap-3">
            <XCircle className="h-5 w-5 text-[#F87171] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-sm font-mono font-semibold text-white">
                {isIneligible && claim.flight.arrivalDelayMinutes < 180 && claim.flight.isOperatingCarrierEUUK
                  ? "Why this flight was denied: Delay Under 3 Hours"
                  : "Why this flight was denied: Non-EU Operating Metal"}
              </h4>
              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                {isIneligible && claim.flight.arrivalDelayMinutes < 180 && claim.flight.isOperatingCarrierEUUK ? (
                  <>
                    Arrival delay is <strong>{Math.floor(claim.flight.arrivalDelayMinutes / 60)}h {claim.flight.arrivalDelayMinutes % 60}m</strong>. Under CJEU <em>Sturgeon v Condor</em>, statutory delay compensation under EU261 / UK261 applies only when arrival at the final destination is delayed by <strong>3 hours or more</strong>. Paid telemetry was skipped ($0.00 spent).
                  </>
                ) : (
                  <>
                    Operating carrier is <strong>{claim.flight.operatingCarrier || "a non-EU carrier"}</strong>. Under Regulation (EC) No 261/2004 Article 3(1)(b), EU261 only covers flights departing a third country (such as the US) if operated by an EU-licensed carrier. Even though tickets were ticketed as a codeshare and the arrival delay was +{Math.floor((claim.flight.arrivalDelayMinutes || 210) / 60)}h {(claim.flight.arrivalDelayMinutes || 210) % 60}m, the physical operating metal governs jurisdiction.
                  </>
                )}
              </p>
              <div className="pt-2 text-xs text-slate-400 font-sans border-t border-white/[0.06]">
                <strong className="text-slate-200">What would change the verdict:</strong>{" "}
                {claim.flight.arrivalDelayMinutes < 180 && claim.flight.isOperatingCarrierEUUK
                  ? "An arrival delay of 3 hours (180 min) or more at the final destination would trigger EU261 / UK261 eligibility screening."
                  : "If the aircraft was operated by European metal (e.g. Air France) or departed from a European airport (e.g. CDG → JFK), a 3-hour arrival delay would entitle passengers to €600 compensation."}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* HOLD FLIGHT: Weather Defense / Insufficient Telemetry Explanation + Contested Claim Template */
        <div className="rounded-2xl bg-[#0A0F1F] border border-[#FBBF24]/20 p-5 shadow-xl space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[#FBBF24] shrink-0 mt-0.5" />
            <div className="space-y-1 flex-1 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h4 className="text-sm font-mono font-semibold text-white">
                  {claim.badge === "LIVE"
                    ? claim.weather?.isConflict
                      ? "Why this claim is on hold: Miner vs METAR Conflict"
                      : claim.verdict === "INSUFFICIENT_EVIDENCE"
                      ? "Why this claim is on hold: Insufficient Evidence"
                      : claim.weather?.citesFaaData
                      ? "Why this claim is on hold: FAA or weather disruption reported"
                      : "Why this claim is on hold: Miner reports a disruption (unverified)"
                    : claim.verdict === "INSUFFICIENT_EVIDENCE"
                    ? "Why this claim is on hold: Insufficient Evidence"
                    : "Why this claim is on hold: Convective Weather Alert Flagged"}
                </h4>

                {isContested && claim.draftClaimLetter && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={runProofread}
                      disabled={proofLoading}
                      className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-mono text-slate-300 transition cursor-pointer disabled:opacity-50"
                    >
                      <span>
                        {proofLoading
                          ? "Checking..."
                          : proofResult?.applied
                          ? "Fixed (#7812)"
                          : proofResult
                          ? proofResult.errorCount === 0
                            ? "Clean (#7812)"
                            : `${proofResult.errorCount} fix${proofResult.errorCount === 1 ? "" : "es"}`
                          : "Proofread"}
                      </span>
                    </button>

                    {proofResult && proofResult.errorCount > 0 && onUpdateLetter && (
                      <button
                        onClick={applyProofFixes}
                        className="py-1.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-mono font-semibold text-emerald-300 transition cursor-pointer"
                      >
                        Apply
                      </button>
                    )}

                    <button
                      onClick={onCopyLetter}
                      className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-semibold text-white transition cursor-pointer"
                    >
                      {letterCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#34D399]" />
                          <span className="text-[#34D399]">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-slate-400" />
                          <span>Copy Contested Notice</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={onDownloadPackage}
                      className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs transition shadow-lg shadow-amber-500/20 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5 text-black" />
                      <span>Download Notice</span>
                    </button>
                  </div>
                )}
              </div>

              {proofError && isContested && (
                <div className="text-[11px] font-mono text-amber-300">{proofError}</div>
              )}

              {isHistoricalHold && (
                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <button
                    onClick={runArchiveWeather}
                    disabled={archiveLoading}
                    className="py-1.5 px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs font-mono font-semibold text-cyan-300 transition cursor-pointer disabled:opacity-50"
                  >
                    {archiveLoading ? "Checking archive..." : `Archive weather (#6765) · ${claim.flight.origin}`}
                  </button>
                  {archiveError && (
                    <span className="text-[11px] font-mono text-amber-300">{archiveError}</span>
                  )}
                </div>
              )}

              {archiveResult && (
                <div className="mt-2 rounded-xl bg-[#070B14] border border-cyan-500/25 p-3 text-xs font-mono text-slate-200 leading-relaxed">
                  <span className="text-cyan-400 font-semibold">
                    #6765 Archive ({archiveResult.location} · {archiveResult.date}):{" "}
                  </span>
                  <span>{archiveResult.summary}</span>
                </div>
              )}

              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                {claim.verdict === "INSUFFICIENT_EVIDENCE"
                  ? claim.recommendationText
                  : claim.badge === "LIVE"
                  ? `${claim.weather?.citesFaaData ? "An FAA or weather disruption was reported" : "The purchased miner reported a disruption (unverified)"} at the departure corridor. The carrier may invoke Article 5(3) extraordinary circumstances. SkyClaim provides a Contested Claim Notice template requesting carrier proof of reasonable measures.`
                  : "A severe meteorological alert was recorded at the departure corridor. The carrier will invoke Article 5(3) extraordinary circumstances. SkyClaim provides a Contested Claim Notice template requesting peer departure records and Art. 5(3) substantiation."}
              </p>
              <div className="pt-2 text-xs text-slate-400 font-sans border-t border-white/[0.06]">
                <strong className="text-slate-200">What would change the verdict:</strong> Demonstrating that other commercial flights departed the same corridor within the scheduled window without cancellation creates grounds to challenge the airline&apos;s Article 5(3) extraordinary circumstances defense.
              </div>
            </div>
          </div>

          {isContested && claim.draftClaimLetter && (
            <div className="rounded-xl bg-[#070B14] border border-white/[0.06] p-4 text-xs font-mono text-slate-300 max-h-56 overflow-y-auto whitespace-pre-wrap leading-relaxed">
              {claim.draftClaimLetter}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
