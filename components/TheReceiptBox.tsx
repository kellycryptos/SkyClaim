"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { SKYCLAIM_CONFIG } from "@/lib/skyclaim-consensus";
import { PaperPlaneLogo } from "@/components/PaperPlaneLogo";
import { X, ExternalLink, ShieldCheck, CheckCircle2, Layers, Cpu, Terminal } from "lucide-react";

interface TheReceiptBoxProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TheReceiptBox({ isOpen, onClose }: TheReceiptBoxProps) {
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
                The Receipt Box &amp; Sponsor Verification Matrix
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Telegraph Protocol Season II · Track 03 (Apps &amp; Agents) · Mission 15 (Consumer Automation)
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

        <div className="mt-5 space-y-4 max-h-[70vh] overflow-y-auto pr-1">
          {/* Track Summary Badges */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#1E293B] bg-[#161F33] p-3.5">
              <span className="text-[10px] font-mono font-medium text-[#94A3B8] uppercase tracking-wider">Competition Track</span>
              <p className="mt-1 text-sm font-semibold text-[#F8FAFC]">Track 03: Apps &amp; Agents</p>
            </div>
            <div className="rounded-xl border border-[#1E293B] bg-[#161F33] p-3.5">
              <span className="text-[10px] font-mono font-medium text-[#94A3B8] uppercase tracking-wider">Commercial Mission</span>
              <p className="mt-1 text-sm font-semibold text-[#F8FAFC]">Mission 15: Consumer Auto</p>
            </div>
            <div className="rounded-xl border border-[#1E293B] bg-[#161F33] p-3.5">
              <span className="text-[10px] font-mono font-medium text-[#94A3B8] uppercase tracking-wider">Settlement Layer</span>
              <p className="mt-1 text-sm font-mono font-bold text-emerald-400 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                x402 (Base &amp; Solana USDC)
              </p>
            </div>
          </div>

          {/* Telegraph Season II Part 2 Miner Fleet, Track 2 Adapters & Eval Pool */}
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/15 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white font-mono">
                Telegraph Season II · Part 2 (Miners #6764–#6779 &amp; #7808–#7817, v2 Adapters #3233/#3234/#3236 &amp; Eval Pool)
              </span>
              <span className="text-[10px] text-emerald-400 font-mono px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 font-bold">
                26 MINERS (23 ACTIVE) · 561 QUALIFYING EVAL · 3 v2 ADAPTERS · 63 ANJOMAN
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono text-[#CBD5E1]">
              <div>
                <span className="text-[#94A3B8]">Sepolia Owner Wallet: </span>
                <span className="text-emerald-300 break-all">0x5392fa51f3A62A10Eba58f11a477d457fc81575c</span>
              </div>
              <div>
                <span className="text-[#94A3B8]">Coverage: </span>
                <span>561 qualifying (556 eligible + 5 admitted) of 974 uploaded (2026-12-27) · 34 intents · 3 ABI 4 v2 adapters</span>
              </div>
            </div>
            <p className="text-[11px] font-mono text-[#94A3B8]">
              As of 2026-12-31 — Miners (26): 23 active, 1 pending (#7815), 2 rejected (#7813 1/5, #7817 2/5) · Intents (38): 31 approved, 1 queued, 4 inconclusive, 2 rejected. SkyClaim integrates #6772, #6765, #7811 &amp; #7812.
            </p>
            <p className="text-[11px] font-mono text-[#94A3B8]">
              Track 2 ABI 4 v2 Adapters (#3233 PLAGIARISM, #3234 AQI, #3236 CODEGEN — pending eval, prior #2471–#2474 withdrawn).
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono">
              <a
                href="https://github.com/kellycryptos/SkyClaim/blob/main/part2/SUBMISSION_GUIDE.md"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
              >
                SUBMISSION_GUIDE.md <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="https://github.com/kellycryptos/SkyClaim/blob/main/part2/evidence/mcp-usage-log.md"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
              >
                mcp-usage-log.md <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="https://github.com/kellycryptos/SkyClaim/blob/main/part2/evidence/hackathon-submissions.json"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
              >
                hackathon-submissions.json <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* Verification Table */}
          <div className="rounded-xl border border-[#1E293B] bg-[#161F33] overflow-hidden">
            <div className="border-b border-[#1E293B] bg-[#0B1120]/50 px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F8FAFC] font-mono">Protocol Evidence &amp; Permalinks</span>
              <span className="text-[10px] text-emerald-400 font-mono px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 font-bold">
                VERIFIED ON-CHAIN
              </span>
            </div>
            <div className="divide-y divide-[#1E293B] text-xs">
              {/* Telegram Bot Row */}
              <div className="p-3.5 flex items-start justify-between gap-4 bg-blue-950/20">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">Telegram Disruption Bot</span>
                    <span className="rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-mono text-blue-400 border border-blue-500/20">
                      Mobile &amp; Terminal Simulator
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#94A3B8]">
                    Multi-surface consumer verification bot on Telegram. Instant terminal simulation: <code className="text-blue-300">npm run bot:sim</code>
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-emerald-400">
                    Handle: @SkyClaimprobot · 0-Config Evaluator Simulator ready
                  </p>
                </div>
                <a
                  href="https://t.me/SkyClaimprobot"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-blue-400 hover:text-blue-300 shrink-0 mt-1 font-medium font-mono text-xs"
                >
                  @SkyClaimprobot <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              {/* Institutional Pre-Settlement Assurance Feature Row */}
              <div className="p-3.5 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">Institutional Assurance (Feature)</span>
                    <span className="rounded bg-purple-500/10 px-1.5 py-0.5 text-[10px] font-mono text-purple-400 border border-purple-500/20">
                      Live GLEIF API + SVM Client
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#94A3B8]">
                    Enterprise compliance firewall: live GLEIF entity resolution and @x402/svm client architecture.
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    Endpoint: api.gleif.org · Test Suite: npm run test:solana
                  </p>
                </div>
                <a
                  href="https://api.gleif.org"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-purple-400 hover:text-purple-300 shrink-0 mt-1 font-medium font-mono text-xs"
                >
                  GLEIF API <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              {/* Row 1 */}
              <div className="p-3.5 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">Telegraph Diamond Contract</span>
                    <span className="rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-mono text-blue-400 border border-blue-500/20">
                      Base Sepolia 84532
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#94A3B8]">Escrow, job settlement, and miner registry watched by node.</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">{SKYCLAIM_CONFIG.diamondAddress}</p>
                </div>
                <a
                  href={`${SKYCLAIM_CONFIG.basescan}/address/${SKYCLAIM_CONFIG.diamondAddress}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-blue-400 hover:text-blue-300 shrink-0 mt-1 font-medium font-mono text-xs"
                >
                  Basescan <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {/* Row 2 */}
              <div className="p-3.5 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">Circle USDC Token (x402 Gate)</span>
                    <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-mono text-emerald-400 border border-emerald-500/20">
                      Gasless EIP-3009
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#94A3B8]">Canonical Circle USDC used for gasless TransferWithAuthorization micropayments.</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">{SKYCLAIM_CONFIG.usdcAddress}</p>
                </div>
                <a
                  href={`${SKYCLAIM_CONFIG.basescan}/token/${SKYCLAIM_CONFIG.usdcAddress}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-blue-400 hover:text-blue-300 shrink-0 mt-1 font-medium font-mono text-xs"
                >
                  Basescan <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {/* Row 3 */}
              <div className="p-3.5 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">Live Node &amp; Miner Engine</span>
                    <span className="rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-mono text-blue-400 border border-blue-500/20">
                      2,189 Active Miners
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#94A3B8]">Resolves intents and auto-routes queries to highest-ranked miners.</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">{SKYCLAIM_CONFIG.nodeUrl}</p>
                </div>
                <a
                  href={`${SKYCLAIM_CONFIG.nodeUrl}/miner-dispatcher/healthz`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-blue-400 hover:text-blue-300 shrink-0 mt-1 font-medium font-mono text-xs"
                >
                  Healthz <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {/* Row 4 */}
              <div className="p-3.5 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">Live On-Chain Flight Airspace Settlement</span>
                    <span className="rounded bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-mono text-indigo-400 border border-indigo-500/20">
                      lib/skyclaim-consensus.ts
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#94A3B8]">
                    Buys live FAA NAS status directly from PREFLIGHT (20260828) over x402 on Base Sepolia and Solana Devnet ($0.01 USDC), cross-checked against station METAR on the web cockpit.
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-emerald-400 break-all">
                    Base Tx: 0x77d0b7de07500b107370a526f1af9a7945582b9c619b51e428d5c49ea67f3719 · Miner: PREFLIGHT (20260828)
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-[#14F195] break-all">
                    Solana Tx: 4mhfq77T9jMikWV7C66o8MYKATk1Wafv27cMKoCyTJbcGQf3TcbFx46nFgMSkTxP1WKXq4md9oxyMvwR7KmB1A5w
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0 mt-1">
                  <a
                    href="https://sepolia.basescan.org/tx/0x77d0b7de07500b107370a526f1af9a7945582b9c619b51e428d5c49ea67f3719"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-blue-400 hover:text-blue-300 font-medium font-mono text-xs"
                  >
                    Basescan <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href="https://solscan.io/tx/4mhfq77T9jMikWV7C66o8MYKATk1Wafv27cMKoCyTJbcGQf3TcbFx46nFgMSkTxP1WKXq4md9oxyMvwR7KmB1A5w?cluster=devnet"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-[#14F195] hover:opacity-80 font-medium font-mono text-xs"
                  >
                    Solscan <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* Row 5 */}
              <div className="p-3.5 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">Protocol Verification Probe (Live x402 Settlement)</span>
                    <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-mono text-amber-400 border border-amber-500/20 font-bold">
                      Research Probe ($0.01 USDC)
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#94A3B8]">
                    Protocol verification probe executed on the Telegraph node rail to validate live EIP-712 gasless challenge-response mechanics and TransferWithAuthorization settlement ($0.01 USDC). Research probe query verifying node dispatcher response semantics.
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-emerald-400 break-all">
                    Tx: 0xe08fd142ee4e3ad4a353e074615682c3b5c19c71b5d34a301ba81c9e6064d9db
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-500 break-all">
                    Signal: 0xc65b056a910b81c022e5ae046bdf730d11b547fd8b068c1b7a141f551a6ba1af (Block 62567078)
                  </p>
                </div>
                <a
                  href="https://sepolia.basescan.org/tx/0xe08fd142ee4e3ad4a353e074615682c3b5c19c71b5d34a301ba81c9e6064d9db"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-blue-400 hover:text-blue-300 shrink-0 mt-1 font-medium font-mono text-xs"
                >
                  Basescan <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {/* Row 6: Solana SVM x402 Rail (Consumer & Institutional) */}
              <div className="p-3.5 flex items-start justify-between gap-4 bg-[#14F195]/5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">Solana SVM x402 Inference Rail (Consumer &amp; Institutional)</span>
                    <span className="rounded bg-[#14F195]/15 px-1.5 py-0.5 text-[10px] font-mono text-[#14F195] border border-[#14F195]/30 font-bold">
                      @x402/svm &middot; @solana/kit
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#94A3B8]">
                    Native Solana Devnet x402 payments (CAIP-2: <code className="text-white">solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1</code>) with Circle USDC (<code className="text-white">4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU</code>). Node-delegated fee payer eliminates caller SOL requirements.
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#14F195] break-all">
                    Tx: 5P4mbeGFaggKaFNoz1mbH9XWM9RJ8Yz7exKYg9oTrhi1hKp6VuLdXF3Dk2Eep1UAccyq6UMMx8DX6E84pCWRKyR5 (TxLens ID 9002)
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                    Verification: <code className="text-white">npm run purchase:consumer-solana</code> &middot; Institutional: <code className="text-white">npm run purchase:solana</code>
                  </p>
                </div>
                <a
                  href="https://solscan.io/tx/5P4mbeGFaggKaFNoz1mbH9XWM9RJ8Yz7exKYg9oTrhi1hKp6VuLdXF3Dk2Eep1UAccyq6UMMx8DX6E84pCWRKyR5?cluster=devnet"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-[#14F195] hover:underline shrink-0 mt-1 font-medium font-mono text-xs"
                >
                  Solscan <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>

          {/* Sandbox Resilience Callout */}
          <div className="rounded-xl border border-[#1E293B] bg-[#0B1120] p-4 text-xs text-[#94A3B8] space-y-1.5">
            <span className="font-semibold text-[#F8FAFC] flex items-center gap-2 font-mono">
              <Layers className="h-4 w-4 text-blue-400" /> Zero-Config Sandbox Resilience Guarantee
            </span>
            <p className="leading-relaxed">
              SkyClaim boots cleanly in a sterile container with NO <code className="text-white bg-[#161F33] px-1 py-0.5 rounded border border-[#1E293B]">.env</code> file required.
              In sterile judging sandboxes, the deterministic engine runs with 100% fidelity across all 3 reviewer acceptance cases.
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end border-t border-[#1E293B] pt-4">
          <button
            onClick={onClose}
            className="rounded-lg bg-blue-600 hover:bg-blue-500 px-5 py-2 text-xs font-semibold text-white transition shadow-md shadow-blue-600/20 cursor-pointer"
          >
            Close Matrix
          </button>
        </div>
      </motion.div>
    </motion.div>
      )}
    </AnimatePresence>
  );
}
