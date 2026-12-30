"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PaperPlaneLogo } from "@/components/PaperPlaneLogo";
import { X, Code, Terminal, ExternalLink, ShieldAlert, Cpu } from "lucide-react";

interface ApiDocsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ApiDocsModal({ isOpen, onClose }: ApiDocsModalProps) {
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: "spring", duration: 0.3, bounce: 0 }}
            className="relative w-full max-w-3xl rounded-2xl border border-white/[0.1] bg-[#0E1526] p-6 shadow-2xl"
          >
        <div className="flex items-center justify-between border-b border-[#1E293B] pb-4">
          <div className="flex items-center gap-3">
            <PaperPlaneLogo size={36} />
            <div>
              <h2 className="text-base font-bold text-[#F8FAFC] tracking-tight font-mono">
                SkyClaim API &amp; Telegraph Protocol Docs
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Deterministic EU261 disruption screening and x402 on-chain telemetry endpoints
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-[#161F33] hover:text-white transition cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 max-h-[70vh] overflow-y-auto pr-1 text-xs">
          {/* Endpoint 1 */}
          <div className="rounded-xl border border-[#1E293B] bg-[#161F33] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 font-mono font-bold text-[11px]">
                  POST
                </span>
                <code className="text-[#F8FAFC] font-mono font-semibold text-xs">/api/claim</code>
              </div>
              <span className="text-slate-400 text-[11px] font-mono">Rate Limit: 15 req/min</span>
            </div>
            <p className="text-[#94A3B8] text-[11px]">
              Verifies flight disruption status against EU261/UK261 criteria and purchases departure weather intelligence if arrival delay &ge; 3 hours.
            </p>
            <div className="mt-2 bg-[#0B1120] p-3 rounded-lg border border-[#1E293B] font-mono text-[11px] text-slate-300">
              <div className="text-slate-500">// Request Payload (arrivalDelayMinutes optional)</div>
              {`{ "flightNumber": "BA178", "flightDate": "2026-12-08", "arrivalDelayMinutes": 222, "network": "base" }`}
            </div>
          </div>

          {/* Endpoint 2 */}
          <div className="rounded-xl border border-[#1E293B] bg-[#161F33] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono font-bold text-[11px]">
                  GET
                </span>
                <code className="text-[#F8FAFC] font-mono font-semibold text-xs">/api/health</code>
              </div>
              <span className="text-emerald-400 text-[11px] font-mono font-bold">Status: 200 OK</span>
            </div>
            <p className="text-[#94A3B8] text-[11px]">
              Returns node health, Base Sepolia &amp; Solana Devnet rail readiness, and active miner routing status.
            </p>
          </div>

          {/* Endpoint 3 */}
          <div className="rounded-xl border border-[#1E293B] bg-[#161F33] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 font-mono font-bold text-[11px]">
                  POST
                </span>
                <code className="text-[#F8FAFC] font-mono font-semibold text-xs">/api/telegram/webhook</code>
              </div>
              <span className="text-slate-400 text-[11px] font-mono">Telegraph-Only Bot</span>
            </div>
            <p className="text-[#94A3B8] text-[11px]">
              Handles live Telegram bot commands (<code className="text-slate-200">/claim</code>, <code className="text-slate-200">/rights</code>, <code className="text-slate-200">/ledger</code>) using Telegraph Protocol evidence only.
            </p>
          </div>

          {/* Protocol Integration Callout */}
          <div className="rounded-xl border border-[#1E293B] bg-[#0B1120] p-4 space-y-2">
            <div className="flex items-center gap-2 font-mono text-white font-semibold">
              <Cpu className="h-4 w-4 text-blue-400" />
              <span>x402 Micropayment Rail (Base Sepolia &amp; Solana Devnet)</span>
            </div>
            <p className="text-[#94A3B8] leading-relaxed">
              SkyClaim queries <code className="text-white bg-[#161F33] px-1 py-0.5 rounded">PREFLIGHT (20260828)</code> directly via <code className="text-white bg-[#161F33] px-1 py-0.5 rounded">/miner-dispatcher/v1/20260828/travel-disruption</code> (with <code className="text-white bg-[#161F33] px-1 py-0.5 rounded">TRAVEL_DISRUPTION_GENERAL</code> on <code className="text-white bg-[#161F33] px-1 py-0.5 rounded">/engine/v1/ask</code> as fallback). On HTTP 402, it settles $0.01 testnet USDC via gasless EIP-712 on Base Sepolia or SVM x402 on Solana Devnet, capped at $0.05/call and $5.00/day.
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end border-t border-[#1E293B] pt-4">
          <button
            onClick={onClose}
            className="rounded-lg bg-blue-600 hover:bg-blue-500 px-5 py-2 text-xs font-semibold text-white transition shadow-md shadow-blue-600/20 cursor-pointer"
          >
            Close Docs
          </button>
        </div>
      </motion.div>
    </motion.div>
      )}
    </AnimatePresence>
  );
}
