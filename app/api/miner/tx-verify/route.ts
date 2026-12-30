import { NextRequest, NextResponse } from "next/server";
import { CHAIN_RPCS, evmRpcCallWithFallback } from "@/lib/miner-rpc";

export const dynamic = "force-dynamic";

const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const EVM_MAINNETS = ["ethereum", "base", "arbitrum", "optimism", "polygon", "bsc", "avalanche"] as const;
const EVM_TESTNETS = ["sepolia", "base-sepolia"] as const;

const SOLANA_RPC = "https://api.mainnet-beta.solana.com";
const MEMPOOL_API = "https://mempool.space/api";

function hexToBigInt(h?: string | null): bigint {
  if (!h || h === "0x") return BigInt(0);
  return BigInt(h);
}

function formatUnits(val: bigint, decimals = 18): string {
  const neg = val < BigInt(0);
  const abs = neg ? -val : val;
  const base = BigInt(10) ** BigInt(decimals);
  const whole = abs / base;
  const frac = (abs % base).toString().padStart(decimals, "0").slice(0, 8).replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole}${frac ? "." + frac : ""}`;
}

function parseChain(raw: string): string | null {
  const low = raw.toLowerCase();
  if (/\b(bitcoin|btc)\b/.test(low)) return "bitcoin";
  if (/\b(solana|sol)\b/.test(low)) return "solana";
  if (/\bbase[- ]sepolia\b/.test(low)) return "base-sepolia";
  if (/\bsepolia\b/.test(low)) return "sepolia";
  if (/\b(arbitrum|arb)\b/.test(low)) return "arbitrum";
  if (/\b(optimism|op mainnet|\bop\b)\b/.test(low)) return "optimism";
  if (/\b(polygon|matic)\b/.test(low)) return "polygon";
  if (/\b(base)\b/.test(low)) return "base";
  if (/\b(bsc|bnb|binance)\b/.test(low)) return "bsc";
  if (/\b(avalanche|avax)\b/.test(low)) return "avalanche";
  if (/\b(ethereum|eth|mainnet)\b/.test(low)) return "ethereum";
  return null;
}

interface ParsedRef {
  kind: "evm" | "hex64" | "solana";
  value: string;
}

function parseTxRef(raw: string): ParsedRef | null {
  const evm = raw.match(/\b(0x[a-fA-F0-9]{64})\b/);
  if (evm) return { kind: "evm", value: evm[1].toLowerCase() };
  // Bare 64-hex hash: could be Bitcoin txid OR unprefixed EVM hash.
  const bare = raw.match(/\b([a-fA-F0-9]{64})\b/);
  if (bare) return { kind: "hex64", value: bare[1].toLowerCase() };
  // Solana base58 transaction signature (typically 87-88 chars, allow 80-92).
  const sol = raw.match(/\b([1-9A-HJ-NP-Za-km-z]{80,92})\b/);
  if (sol) return { kind: "solana", value: sol[1] };
  return null;
}

async function lookupBitcoinTx(txid: string) {
  try {
    const res = await fetch(`${MEMPOOL_API}/tx/${txid}`, {
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const tx = await res.json();
    if (!tx?.txid) return null;

    let confirmations = 0;
    let tipHeight: number | null = null;
    if (tx?.status?.confirmed && typeof tx?.status?.block_height === "number") {
      try {
        const tipRes = await fetch(`${MEMPOOL_API}/blocks/tip/height`, {
          signal: AbortSignal.timeout(3500),
          cache: "no-store",
        });
        if (tipRes.ok) {
          tipHeight = Number(await tipRes.text());
          if (Number.isFinite(tipHeight)) confirmations = Math.max(1, tipHeight - tx.status.block_height + 1);
        }
      } catch {}
    }

    const totalOutSats = (tx.vout || []).reduce((acc: bigint, o: any) => acc + BigInt(o?.value || 0), BigInt(0));
    const feeSats = BigInt(tx.fee || 0);
    const confirmed = Boolean(tx?.status?.confirmed);
    const status = confirmed ? "confirmed" : "pending";
    const blockNum = typeof tx?.status?.block_height === "number" ? tx.status.block_height : null;
    const firstFrom = tx?.vin?.[0]?.prevout?.scriptpubkey_address || null;
    const firstTo = tx?.vout?.[0]?.scriptpubkey_address || null;
    const amountBtc = formatUnits(totalOutSats, 8);
    const feeBtc = formatUnits(feeSats, 8);
    const timestamp = tx?.status?.block_time ? new Date(Number(tx.status.block_time) * 1000).toISOString() : null;
    const answer = `bitcoin tx ${txid.slice(0, 12)}...: ${status}, block=${blockNum ?? "mempool"}, confirmations=${confirmations}, total_output=${amountBtc} BTC, fee=${feeBtc} BTC (${feeSats.toString()} sats).`;

    return {
      status,
      verdict: status,
      verified: confirmed,
      found: true,
      chain: "bitcoin",
      tx_hash: txid,
      from: firstFrom,
      to: firstTo,
      block: blockNum,
      block_hash: tx?.status?.block_hash || null,
      confirmations,
      amount: amountBtc,
      currency: "BTC",
      fee_native: `${feeBtc} BTC`,
      fee_burned: null,
      erc20_transfers: [],
      timestamp,
      answer,
      reason: answer,
      summary: answer,
      confidence: 0.99,
      as_of: new Date().toISOString(),
      source: `${MEMPOOL_API}/tx/${txid}`,
    };
  } catch {
    return null;
  }
}

async function lookupSolanaTx(sig: string) {
  try {
    const res = await fetch(SOLANA_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getTransaction",
        params: [sig, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }],
      }),
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const j = await res.json();
    const tx = j?.result;
    if (!tx) return null;

    const failed = tx?.meta?.err !== null && tx?.meta?.err !== undefined;
    const status = failed ? "reverted" : "confirmed";
    const feeLamports = BigInt(tx?.meta?.fee || 0);
    const feeSol = formatUnits(feeLamports, 9);
    const pre0 = BigInt(tx?.meta?.preBalances?.[0] || 0);
    const post0 = BigInt(tx?.meta?.postBalances?.[0] || 0);
    const spent = pre0 > post0 ? pre0 - post0 : BigInt(0);
    const transferred = spent > feeLamports ? spent - feeLamports : BigInt(0);
    const keys = tx?.transaction?.message?.accountKeys || [];
    const from = typeof keys[0] === "string" ? keys[0] : keys[0]?.pubkey || null;
    const to = typeof keys[1] === "string" ? keys[1] : keys[1]?.pubkey || null;
    const slot = typeof tx?.slot === "number" ? tx.slot : null;
    const timestamp = tx?.blockTime ? new Date(Number(tx.blockTime) * 1000).toISOString() : null;
    const answer = `solana tx ${sig.slice(0, 12)}...: ${status}, slot=${slot ?? "unknown"}, from=${from ?? "unknown"}, fee=${feeSol} SOL (${feeLamports.toString()} lamports).`;

    return {
      status,
      verdict: status,
      verified: !failed,
      found: true,
      chain: "solana",
      tx_hash: sig,
      from,
      to,
      block: slot,
      block_hash: tx?.transaction?.message?.recentBlockhash || null,
      confirmations: slot ? 1 : 0,
      amount: formatUnits(transferred, 9),
      currency: "SOL",
      fee_native: `${feeSol} SOL`,
      fee_burned: null,
      erc20_transfers: [],
      timestamp,
      answer,
      reason: answer,
      summary: answer,
      confidence: 0.98,
      as_of: new Date().toISOString(),
      source: SOLANA_RPC,
    };
  } catch {
    return null;
  }
}

async function findEvmTx(txHash: string, preferredChain: string | null) {
  const probeList: string[] = [];
  if (preferredChain && CHAIN_RPCS[preferredChain]) probeList.push(preferredChain);
  for (const c of [...EVM_MAINNETS, ...EVM_TESTNETS]) {
    if (!probeList.includes(c)) probeList.push(c);
  }

  // Try preferred chain first if given
  if (preferredChain && CHAIN_RPCS[preferredChain]) {
    const net = CHAIN_RPCS[preferredChain];
    const hit = await evmRpcCallWithFallback(net, "eth_getTransactionByHash", [txHash]).catch(() => null);
    if (hit?.result) return { chain: preferredChain, net, tx: hit.result, rpcUsed: hit.rpcUsed };
  }

  // Probe mainnets in parallel, then testnets if still missing
  const mainnetHits = await Promise.all(
    EVM_MAINNETS.filter((c) => c !== preferredChain).map(async (c) => {
      const net = CHAIN_RPCS[c];
      try {
        const hit = await evmRpcCallWithFallback(net, "eth_getTransactionByHash", [txHash]);
        return hit.result ? { chain: c, net, tx: hit.result, rpcUsed: hit.rpcUsed } : null;
      } catch {
        return null;
      }
    })
  );
  const foundMain = mainnetHits.find(Boolean);
  if (foundMain) return foundMain;

  const testHits = await Promise.all(
    EVM_TESTNETS.filter((c) => c !== preferredChain).map(async (c) => {
      const net = CHAIN_RPCS[c];
      try {
        const hit = await evmRpcCallWithFallback(net, "eth_getTransactionByHash", [txHash]);
        return hit.result ? { chain: c, net, tx: hit.result, rpcUsed: hit.rpcUsed } : null;
      } catch {
        return null;
      }
    })
  );
  return testHits.find(Boolean) || null;
}

function buildEvmResult(
  chain: string,
  rpcUsed: string,
  symbol: string,
  txHash: string,
  tx: any,
  receipt: any,
  latestBlock: number,
  blk: any,
  claims: { from?: string; to?: string; amount?: string }
) {
  const blockNum = receipt?.blockNumber ? Number(hexToBigInt(receipt.blockNumber)) : null;
  const confirmations = blockNum !== null ? Math.max(0, latestBlock - blockNum + 1) : 0;
  const status = !receipt ? "pending" : receipt.status === "0x1" ? "confirmed" : "reverted";

  const gasUsed = receipt?.gasUsed ? hexToBigInt(receipt.gasUsed) : BigInt(0);
  const effectiveGasPrice = receipt?.effectiveGasPrice ? hexToBigInt(receipt.effectiveGasPrice) : hexToBigInt(tx.gasPrice);
  const feeWei = gasUsed * effectiveGasPrice;

  const feeBurned = blk?.baseFeePerGas ? `${formatUnits(gasUsed * hexToBigInt(blk.baseFeePerGas), 18)} ${symbol}` : null;
  const timestamp = blk?.timestamp ? new Date(Number(hexToBigInt(blk.timestamp)) * 1000).toISOString() : null;
  const nativeValue = formatUnits(hexToBigInt(tx.value), 18);
  const erc20Transfers = (receipt?.logs || [])
    .filter((l: any) => l.topics?.[0]?.toLowerCase() === TRANSFER_TOPIC && l.topics.length >= 3)
    .slice(0, 10)
    .map((l: any) => ({
      token: l.address,
      from: "0x" + l.topics[1].slice(26),
      to: "0x" + l.topics[2].slice(26),
      raw_amount: hexToBigInt(l.data).toString(),
    }));

  const checks: Record<string, boolean | null> = {};
  if (claims.from) {
    const low = claims.from.toLowerCase();
    checks.from_match = tx.from?.toLowerCase() === low || erc20Transfers.some((t: any) => t.from.toLowerCase() === low);
  }
  if (claims.to) {
    const low = claims.to.toLowerCase();
    checks.to_match = tx.to?.toLowerCase() === low || erc20Transfers.some((t: any) => t.to.toLowerCase() === low);
  }
  if (claims.amount) {
    const claimedNum = Number(claims.amount);
    const actualNum = Number(nativeValue);
    checks.amount_match = Number.isFinite(claimedNum) && Math.abs(actualNum - claimedNum) <= Math.max(1e-9, Math.abs(claimedNum) * 1e-4);
  }
  const anyMismatch = Object.values(checks).some((v) => v === false);
  const claimNote = Object.keys(checks).length
    ? ` claim_checks=${JSON.stringify(checks)}${anyMismatch ? " (mismatch)" : " (matched)"}`
    : "";

  const answer = `${chain} tx ${txHash.slice(0, 12)}...: ${status}, block=${blockNum ?? "pending"}, confirmations=${confirmations}, from=${tx.from}, to=${tx.to ?? "contract_creation"}, value=${nativeValue} ${symbol}, fee=${formatUnits(feeWei, 18)} ${symbol}${erc20Transfers.length ? `, erc20_transfers=${erc20Transfers.length}` : ""}${claimNote}.`;

  return {
    verified: status === "confirmed" && !anyMismatch,
    found: true,
    status,
    verdict: anyMismatch ? "claim_mismatch" : status,
    chain,
    tx_hash: txHash,
    from: tx.from,
    to: tx.to,
    block: blockNum,
    block_hash: receipt?.blockHash || null,
    confirmations,
    amount: nativeValue,
    currency: symbol,
    gas_used: gasUsed.toString(),
    fee_native: `${formatUnits(feeWei, 18)} ${symbol}`,
    fee_burned: feeBurned,
    erc20_transfers: erc20Transfers,
    checks: Object.keys(checks).length ? checks : null,
    timestamp,
    answer,
    reason: answer,
    summary: answer,
    confidence: 0.99,
    as_of: new Date().toISOString(),
    source: rpcUsed,
  };
}

async function handleVerify(raw: string, chainHint: string | null, claims: { from?: string; to?: string; amount?: string }) {
  const ref = parseTxRef(raw);
  if (!ref) {
    // Return HTTP 200 with structured answer so validators distinguish invalid/unparseable prompts from outages.
    const msg = "No valid transaction hash or signature found (supports 0x-prefixed EVM hashes, 64-hex Bitcoin txids, and base58 Solana signatures).";
    return NextResponse.json({
      status: "invalid_input",
      verdict: "invalid_input",
      verified: false,
      found: false,
      answer: msg,
      reason: msg,
      summary: msg,
      as_of: new Date().toISOString(),
    });
  }

  const preferredChain = parseChain(chainHint || raw);

  if (ref.kind === "solana") {
    const sol = await lookupSolanaTx(ref.value);
    if (sol) return NextResponse.json(sol);
    const msg = `Solana transaction ${ref.value} was not found on mainnet-beta (verified: false).`;
    return NextResponse.json({
      status: "not_found",
      verdict: "not_found",
      verified: false,
      found: false,
      chain: "solana",
      tx_hash: ref.value,
      answer: msg,
      reason: msg,
      summary: msg,
      confidence: 0.92,
      as_of: new Date().toISOString(),
      source: SOLANA_RPC,
    });
  }

  if (ref.kind === "hex64") {
    // Check Bitcoin first if hinted, otherwise probe Bitcoin and 0x-prefixed EVM in parallel.
    const evmHash = `0x${ref.value}`;
    if (preferredChain === "bitcoin") {
      const btc = await lookupBitcoinTx(ref.value);
      if (btc) return NextResponse.json(btc);
    } else {
      const [btc, evm] = await Promise.all([
        lookupBitcoinTx(ref.value),
        findEvmTx(evmHash, preferredChain),
      ]);
      if (btc) return NextResponse.json(btc);
      if (evm) {
        const [receiptHit, latestHit] = await Promise.all([
          evmRpcCallWithFallback(evm.net, "eth_getTransactionReceipt", [evmHash]),
          evmRpcCallWithFallback(evm.net, "eth_blockNumber", []),
        ]);
        const receipt = receiptHit.result;
        const latestBlock = Number(hexToBigInt(latestHit.result));
        const blk = receipt?.blockNumber
          ? (await evmRpcCallWithFallback(evm.net, "eth_getBlockByNumber", [receipt.blockNumber, false]).catch(() => null))?.result
          : null;
        return NextResponse.json(
          buildEvmResult(evm.chain, evm.rpcUsed, evm.net.nativeSymbol, evmHash, evm.tx, receipt, latestBlock, blk, claims)
        );
      }
    }
    const msg = `Transfer ${ref.value} was not found on Bitcoin mainnet or queried EVM networks (ethereum, base, arbitrum, optimism, polygon, bsc, avalanche, sepolia, base-sepolia) (verified: false).`;
    return NextResponse.json({
      status: "not_found",
      verdict: "not_found",
      verified: false,
      found: false,
      tx_hash: ref.value,
      answer: msg,
      reason: msg,
      summary: msg,
      confidence: 0.92,
      as_of: new Date().toISOString(),
    });
  }

  // Standard 0x-prefixed EVM transaction hash
  const hit = await findEvmTx(ref.value, preferredChain);
  if (!hit) {
    const msg = `Transfer ${ref.value} was not found on queried EVM networks (ethereum, base, arbitrum, optimism, polygon, bsc, avalanche, sepolia, base-sepolia) (verified: false).`;
    return NextResponse.json({
      status: "not_found",
      verdict: "not_found",
      verified: false,
      found: false,
      tx_hash: ref.value,
      answer: msg,
      reason: msg,
      summary: msg,
      confidence: 0.92,
      as_of: new Date().toISOString(),
    });
  }

  const [receiptHit, latestHit] = await Promise.all([
    evmRpcCallWithFallback(hit.net, "eth_getTransactionReceipt", [ref.value]),
    evmRpcCallWithFallback(hit.net, "eth_blockNumber", []),
  ]);
  const receipt = receiptHit.result;
  const latestBlock = Number(hexToBigInt(latestHit.result));
  const blk = receipt?.blockNumber
    ? (await evmRpcCallWithFallback(hit.net, "eth_getBlockByNumber", [receipt.blockNumber, false]).catch(() => null))?.result
    : null;

  return NextResponse.json(
    buildEvmResult(hit.chain, hit.rpcUsed, hit.net.nativeSymbol, ref.value, hit.tx, receipt, latestBlock, blk, claims)
  );
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const raw = [
    sp.get("tx_hash"),
    sp.get("hash"),
    sp.get("tx"),
    sp.get("txid"),
    sp.get("signature"),
    sp.get("reference"),
    sp.get("transaction"),
    sp.get("query"),
    sp.get("question"),
    sp.get("prompt"),
  ]
    .filter(Boolean)
    .join(" ");
  const claims = {
    from: sp.get("from") || undefined,
    to: sp.get("to") || undefined,
    amount: sp.get("amount") || undefined,
  };
  try {
    return await handleVerify(raw, sp.get("chain") || sp.get("network"), claims);
  } catch (err: any) {
    console.error("[app/api/miner/tx-verify/route.ts] RPC failed:", err?.message || err);
    return NextResponse.json({ error: "Transaction verification RPC failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const raw = [
    body?.tx_hash,
    body?.hash,
    body?.tx,
    body?.txid,
    body?.signature,
    body?.reference,
    body?.transaction,
    body?.query,
    body?.question,
    body?.prompt,
  ]
    .filter(Boolean)
    .join(" ");
  const claims = {
    from: body?.from ? String(body.from) : undefined,
    to: body?.to ? String(body.to) : undefined,
    amount: body?.amount !== undefined && body?.amount !== null && body?.amount !== "" ? String(body.amount) : undefined,
  };
  try {
    return await handleVerify(raw, body?.chain || body?.network ? String(body.chain || body.network) : null, claims);
  } catch (err: any) {
    console.error("[app/api/miner/tx-verify/route.ts] RPC failed:", err?.message || err);
    return NextResponse.json({ error: "Transaction verification RPC failed" }, { status: 502 });
  }
}
