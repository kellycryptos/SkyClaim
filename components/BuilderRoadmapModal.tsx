"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, CheckCircle2, Clock, Cpu, ShieldCheck, ArrowRight, Sparkles, Terminal, Code } from "lucide-react";

interface BuilderRoadmapModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function BuilderRoadmapModal({ isOpen, onClose }: BuilderRoadmapModalProps) {
  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: "spring", duration: 0.3, bounce: 0 }}
            className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[#090E1A] border border-white/[0.1] rounded-2xl shadow-2xl p-6 sm:p-8 text-slate-100"
          >
        {/* Header */}
        <div className="flex items-center justify-between pb-6 border-b border-[#1E293B]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/20">
                Core Engineering
              </span>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Focused Builder Roadmap
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-400">
              From Autonomous Flight Disruption Verification to Custom Telegraph Aviation Miners and Corporate Travel Integrations
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#1E293B] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Roadmap Stages */}
        <div className="py-6 space-y-8">
          {/* Phase 1: Shipped & Operational */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center justify-center w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-sm font-semibold tracking-wide uppercase text-emerald-400 font-mono">
                Phase 1: Production Live · Dual-Engine Protocol (Current Release)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-8">
              <div className="p-4 rounded-xl bg-[#0D1527] border border-[#1E293B] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">SkyClaim Consumer Disruption</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400">Shipped</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Same-day US transatlantic flight disruption screening under UK261/EU261. Operating carrier metal enforcement, live Telegraph weather telemetry, and NOAA METAR secondary cross-checking.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0D1527] border border-[#1E293B] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">SolSettle Sandbox (Experimental)</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/10 text-purple-300">Companion POC</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Experimental Solana compliance sandbox combining live GLEIF entity lookup with deterministic simulation fixtures.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0D1527] border border-[#1E293B] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">6 Deterministic Acceptance Test Vectors</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400">100% Green</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Rigorous CI/CD sandbox resilience with zero <code className="px-1 py-0.5 rounded bg-white/[0.08] font-mono text-slate-200">.env</code> required. 3 consumer flight presets (BA178, DL401, AF112) + 3 institutional Solana presets (S1, S2, S3).
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0D1527] border border-[#1E293B] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">Dual-Rail Micropayments</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400">Verified</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Real on-chain EIP-712 x402 purchases settled on Base Sepolia with Circle USDC + native Solana SVM x402 payment adapter for agent commerce.
                </p>
              </div>
            </div>
          </div>

          {/* Phase 2: Part 2 Telegraph Miners, Eval Pool & Adapters (Shipped) */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
                <Cpu className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-sm font-semibold tracking-wide uppercase text-blue-400 font-mono">
                Phase 2: Season II Part 2 Miners, Eval Pool &amp; Adapters (Shipped)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-8">
              <div className="p-4 rounded-xl bg-[#0D1527] border border-blue-500/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">16 Telegraph Miners (#6764–#6779)</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300">16 Active · 29 Dec</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  20 deterministic /api/miner/* routes on Vercel across 28 canonical intents (FAA/METAR, Open-Meteo, NVD/OSV, TLS, GLEIF, EuropePMC, Frankfurter FX, DeFiLlama, EVM RPC, DoH/IP, OpenPhish, World Bank).
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0D1527] border border-blue-500/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">561 Eval Rows &amp; 4 ABI 4 Adapters</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/10 text-blue-300">Tracks 2 &amp; 3</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  561 qualifying eval rows (556 eligible + 5 admitted) out of 974 uploaded across 34 intents as of 2026-12-27, plus 4 ABI 4 adapters (#2471–#2474: CODE_GENERATION, URL_SCAN, VULNERABILITY_TRIAGE, PLAGIARISM_DETECTION, pending eval).
                </p>
              </div>
            </div>
          </div>

          {/* Phase 3: Corporate Travel & Claim Vault */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center justify-center w-6 h-6 rounded-full bg-purple-500/20 text-purple-400 border border-purple-500/30">
                <ShieldCheck className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-sm font-semibold tracking-wide uppercase text-purple-400 font-mono">
                Phase 3: B2B Travel Integrations &amp; Smart Contracts (Q2 2027)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-8">
              <div className="p-4 rounded-xl bg-[#0D1527] border border-purple-500/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">Corporate Travel API</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/10 text-purple-300">B2B Webhook</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Direct Concur and Navan expense webhook integrations that automatically capture $0.01 Telegraph airspace receipts whenever a corporate flight is delayed.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0D1527] border border-purple-500/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">Automated Escrow Claim Vault</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/10 text-purple-300">Smart Contract</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  On-chain claim vault that pays instant partial compensation advances upon verified Telegraph disruption consensus and clean METAR confirmation.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-[#1E293B] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5 text-blue-400" />
            <span>Reproduce test suites: <code className="text-slate-200 bg-[#111827] px-1.5 py-0.5 rounded font-mono">npm test</code></span>
          </div>
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium transition cursor-pointer"
          >
            Close Roadmap
          </button>
        </div>
      </motion.div>
    </motion.div>
      )}
    </AnimatePresence>
  );
}
