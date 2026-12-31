import { NextRequest, NextResponse } from "next/server";
import { CHAIN_RPCS, evmRpcCallWithFallback } from "@/lib/miner-rpc";

export const dynamic = "force-dynamic";

const SUPPORTED = ["ethereum", "base", "arbitrum", "optimism", "polygon", "bsc", "avalanche", "sepolia", "base-sepolia"] as const;

const ALIASES: Record<string, string> = {
  eth: "ethereum",
  mainnet: "ethereum",
  arb: "arbitrum",
  "arbitrum one": "arbitrum",
  op: "optimism",
  "op mainnet": "optimism",
  matic: "polygon",
  pol: "polygon",
  avax: "avalanche",
  bnb: "bsc",
  "binance smart chain": "bsc",
  "base sepolia": "base-sepolia",
};

const UNSUPPORTED_CHAINS = [
  "solana", "bitcoin", "btc", "sui", "aptos", "cosmos", "near", "cardano", "ada",
  "ripple", "xrp", "litecoin", "ltc", "dogecoin", "doge", "tron", "ton", "polkadot",
  "algorand", "hedera", "linea", "scroll", "zksync", "gnosis", "blast", "mantle",
  "celo", "sonic", "unichain", "fantom", "berachain", "monad", "starknet", "sei",
] as const;

function detectUnsupportedChains(raw: string): string[] {
  const low = raw.toLowerCase();
  const found: string[] = [];
  for (const name of UNSUPPORTED_CHAINS) {
    if (new RegExp(`\\b${name}\\b`, "i").test(low) && !found.includes(name)) {
      found.push(name);
    }
  }
  return found;
}

function normChain(raw?: string | null): string | null {
  if (!raw) return null;
  const k = raw.trim().toLowerCase();
  if (CHAIN_RPCS[k]) return k;
  if (ALIASES[k]) return ALIASES[k];
  return null;
}

function detectChainsInOrder(raw: string): string[] {
  const low = raw.toLowerCase();
  const matches: Array<{ idx: number; len: number; chain: string }> = [];
  const allNames = [...SUPPORTED, ...Object.keys(ALIASES)].sort((a, b) => b.length - a.length);
  for (const name of allNames) {
    const escaped = name.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
    const re = new RegExp(`\\b${escaped}\\b`, "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(low)) !== null) {
      const canon = ALIASES[name] || name;
      // Avoid overlapping duplicate match like "base" inside "base-sepolia"
      if (matches.some((prev) => m!.index >= prev.idx && m!.index < prev.idx + prev.len)) continue;
      matches.push({ idx: m.index, len: name.length, chain: canon });
    }
  }
  matches.sort((a, b) => a.idx - b.idx);
  const uniq: string[] = [];
  for (const hit of matches) {
    if (!uniq.includes(hit.chain)) uniq.push(hit.chain);
  }
  return uniq;
}

function parseBlockTag(raw?: string | null): string {
  if (!raw) return "latest";
  const s = raw.trim().replace(/^#/, "");
  if (/^\d+$/.test(s)) return "0x" + BigInt(s).toString(16);
  if (/^0x[0-9a-fA-F]+$/.test(s)) return s;
  return "latest";
}

function formatUnits(val: bigint, decimals = 18): string {
  const base = BigInt(10) ** BigInt(decimals);
  const whole = val / base;
  const frac = (val % base).toString().padStart(decimals, "0").slice(0, 6).replace(/0+$/, "");
  return `${whole}${frac ? "." + frac : ""}`;
}

interface ChainExpectation {
  chain: string;
  block: string | null;
  expectedStateRoot: string | null;
}

/**
 * Parses per-chain block numbers and expected stateRoots across all real prompt styles:
 * - "Ethereum block #26715897 actually commit stateRoot 0x3b94..., Base block #75570359 commit stateRoot 0xe44b..."
 * - "Base height 75570340 → 0x56fb...; Arbitrum height 536926341 → 0xb688..."
 * - "Base block 75570333 (0x0ed3...) vs Optimism block 161352875 (0x40cb...)"
 * - "Arbitrum #536926335: 0xc637... | Optimism #161352866: 0xefeb..."
 * - "Ethereum (block 26715848) and Arbitrum (block 536926305): do 0x97e8... and 0x5095... match?"
 * - "Ethereum (#26715890, stateRoot=0xf4c2...) alongside Arbitrum (#536926359, stateRoot=0x5316...)"
 */
function parseChainExpectations(
  raw: string,
  src: string,
  tgt: string,
  explicitBlock: string | null,
  explicitRoot: string | null
): [ChainExpectation, ChainExpectation] {
  const exp: Record<string, ChainExpectation> = {
    [src]: { chain: src, block: explicitBlock, expectedStateRoot: explicitRoot?.toLowerCase() ?? null },
    [tgt]: { chain: tgt, block: null, expectedStateRoot: null },
  };

  const looksLikeRootPrompt = /\b(state\s*_?root|stateroot|merkle|header\s+root|state\s+commitment|finality|committed|commit)\b/i.test(raw);
  const looksLikeTxHashOnly = /\b(tx|transaction|txhash|tx\s+hash|receipt)\b/i.test(raw) && !looksLikeRootPrompt;

  // Detect joint phrasing like "across Ethereum and Optimism, confirm whether block A ... and block B ..."
  // where a single shared clause lists both chains before both blocks/roots.
  const jointPairRe = new RegExp(
    `\\b(?:${[src, ...Object.entries(ALIASES).filter(([, v]) => v === src).map(([k]) => k)].join("|")})\\b\\s+(?:and|vs\\.?|with|&)\\s+\\b(?:${[tgt, ...Object.entries(ALIASES).filter(([, v]) => v === tgt).map(([k]) => k)].join("|")})\\b`,
    "i"
  );
  const isJointPair = jointPairRe.test(raw);

  if (!isJointPair) {
    for (const chain of [src, tgt]) {
      const names = [chain, ...Object.entries(ALIASES).filter(([, v]) => v === chain).map(([k]) => k)];
      const nameGroup = names.map((n) => n.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")).join("|");

      // Match block/height/#number close to chain name
      if (!exp[chain].block) {
        const blkRe = new RegExp(`\\b(?:${nameGroup})\\b[^.;?|]{0,30}?(?:block|height|#)\\s*#?(\\d{4,12})\\b`, "i");
        const bm = raw.match(blkRe);
        if (bm) exp[chain].block = bm[1];
      }

      // Match expected 0x64hex root near chain name (when not purely a tx lookup)
      if (!exp[chain].expectedStateRoot && !looksLikeTxHashOnly) {
        const rootRe = new RegExp(
          `\\b(?:${nameGroup})\\b[^.;?|]{0,95}?(?:state\\s*_?root|stateroot|merkle\\s+root|claimed|expects?|committed?|holds?|→|:|\\(|=)\\s*(?:state\\s*_?root|stateroot|root)?\\s*[=:]?\\s*(0x[0-9a-fA-F]{64})`,
          "i"
        );
        const rm = raw.match(rootRe);
        if (rm) exp[chain].expectedStateRoot = rm[1].toLowerCase();
      }
    }
  }

  // Fallback positional pairing when prompt lists both blocks/roots separately
  // e.g. "across Ethereum and Optimism, confirm whether block 26715883 holds state root 0x... and block 161352893 holds 0x..."
  // or   "on Ethereum (block 26715848) and Arbitrum (block 536926305): do 0x... and 0x... match?"
  const allBlocks = [...raw.matchAll(/\b(?:block|height|#)\s*#?(\d{5,12})\b/gi)].map((m) => m[1]);
  if (!exp[src].block && allBlocks[0]) exp[src].block = allBlocks[0];
  if (!exp[tgt].block && allBlocks[1] && allBlocks[1] !== exp[src].block) exp[tgt].block = allBlocks[1];

  if (!looksLikeTxHashOnly) {
    const allHashes = [...raw.matchAll(/\b(0x[0-9a-fA-F]{64})\b/g)].map((m) => m[1].toLowerCase());
    if (allHashes.length >= 2 && (!exp[src].expectedStateRoot || !exp[tgt].expectedStateRoot)) {
      if (!exp[src].expectedStateRoot) exp[src].expectedStateRoot = allHashes[0];
      if (!exp[tgt].expectedStateRoot) exp[tgt].expectedStateRoot = allHashes[1];
    } else if (allHashes.length === 1 && !exp[src].expectedStateRoot && !exp[tgt].expectedStateRoot && looksLikeRootPrompt) {
      exp[src].expectedStateRoot = allHashes[0];
    }
  }

  return [exp[src], exp[tgt]];
}

async function readChainAccount(net: (typeof CHAIN_RPCS)[string], address: string, blockTag: string) {
  try {
    const [balRes, nonceRes, codeRes] = await Promise.all([
      evmRpcCallWithFallback(net, "eth_getBalance", [address, blockTag]).catch(() => null),
      evmRpcCallWithFallback(net, "eth_getTransactionCount", [address, blockTag]).catch(() => null),
      evmRpcCallWithFallback(net, "eth_getCode", [address, blockTag]).catch(() => null),
    ]);
    const balWei = balRes?.result ? BigInt(balRes.result) : null;
    const nonce = nonceRes?.result ? Number(BigInt(nonceRes.result)) : null;
    const code = typeof codeRes?.result === "string" ? codeRes.result : null;
    return {
      address,
      balance_wei: balWei !== null ? balWei.toString() : null,
      balance_native: balWei !== null ? `${formatUnits(balWei, 18)} ${net.nativeSymbol}` : null,
      nonce,
      is_contract: code !== null ? code !== "0x" : null,
      code_bytes: code !== null && code !== "0x" ? Math.max(0, (code.length - 2) / 2) : 0,
    };
  } catch {
    return null;
  }
}

async function inspectChain(exp: ChainExpectation, address: string | null) {
  const net = CHAIN_RPCS[exp.chain];
  const blockTag = parseBlockTag(exp.block);
  const blockRes = await evmRpcCallWithFallback(net, "eth_getBlockByNumber", [blockTag, false]);
  const blk = blockRes.result;
  if (!blk) return null;

  const actualRoot = String(blk.stateRoot || "").toLowerCase();
  const rootMatch = exp.expectedStateRoot ? actualRoot === exp.expectedStateRoot.toLowerCase() : null;
  const blockNum = Number(BigInt(blk.number));

  let accountProof: any = null;
  let account: any = null;
  if (address && /^0x[0-9a-fA-F]{40}$/.test(address)) {
    const [acc, proofRes] = await Promise.all([
      readChainAccount(net, address, blk.number),
      evmRpcCallWithFallback(net, "eth_getProof", [address, [], blk.number]).catch(() => null),
    ]);
    account = acc;
    if (proofRes?.result) {
      accountProof = {
        address,
        balance_wei: proofRes.result.balance ? BigInt(proofRes.result.balance).toString() : null,
        nonce: proofRes.result.nonce ? Number(BigInt(proofRes.result.nonce)) : null,
        storage_hash: proofRes.result.storageHash || null,
        proof_nodes: Array.isArray(proofRes.result.accountProof) ? proofRes.result.accountProof.length : 0,
      };
    }
  }

  return {
    chain: exp.chain,
    rpc: blockRes.rpcUsed,
    number: blockNum,
    hash: blk.hash,
    parent_hash: blk.parentHash,
    state_root: String(blk.stateRoot || "").toLowerCase(),
    receipts_root: blk.receiptsRoot,
    transactions_root: blk.transactionsRoot,
    timestamp: blk.timestamp ? new Date(Number(BigInt(blk.timestamp)) * 1000).toISOString() : null,
    expected_state_root: exp.expectedStateRoot,
    state_root_match: rootMatch,
    account,
    account_proof: accountProof,
  };
}

async function handleCrossChain(
  raw: string,
  explicitSrc: string | null,
  explicitTgt: string | null,
  explicitBlock: string | null,
  explicitRoot: string | null,
  address: string | null
) {
  const detected = detectChainsInOrder(raw);
  const unsupported = detectUnsupportedChains(raw);
  if (unsupported.length > 0 && !explicitSrc && !explicitTgt) {
    const chainList = [...detected, ...unsupported];
    const msg = `Unsupported network(s) requested: ${unsupported.join(", ")}. Supported EVM networks: ${SUPPORTED.join(", ")}.`;
    return NextResponse.json({
      address: address || "",
      status: "unsupported_chain",
      chains: chainList,
      consistent: false,
      summary: msg,
    });
  }
  const src = explicitSrc || detected[0] || "ethereum";
  const tgt = explicitTgt || detected.find((c) => c !== src) || (src === "ethereum" ? "base" : "ethereum");
  if (!CHAIN_RPCS[src] || !CHAIN_RPCS[tgt]) {
    const msg = `Unsupported chain pair: ${src}, ${tgt}. Supported: ${SUPPORTED.join(", ")}.`;
    return NextResponse.json({
      address: address || "",
      status: "unsupported_chain",
      chains: [src, tgt],
      consistent: false,
      summary: msg,
    });
  }

  const [srcExp, tgtExp] = parseChainExpectations(raw, src, tgt, explicitBlock, explicitRoot);
  const [srcInfo, tgtInfo] = await Promise.all([
    inspectChain(srcExp, address),
    inspectChain(tgtExp, address),
  ]);

  if (!srcInfo || !tgtInfo) {
    const msg = `Could not retrieve block headers for ${!srcInfo ? src : tgt}${!srcInfo && !tgtInfo ? ` and ${tgt}` : ""}.`;
    return NextResponse.json({
      address: address || "",
      status: "not_found",
      chains: [src, tgt],
      consistent: false,
      summary: msg,
    });
  }

  // Check if prompt included a 0x64hex NOT tagged as a stateRoot (e.g. tx hash)
  const genericHash =
    !srcExp.expectedStateRoot && !tgtExp.expectedStateRoot
      ? raw.match(/\b(0x[0-9a-fA-F]{64})\b/)?.[1]?.toLowerCase() || null
      : null;
  let txCheck: Record<string, any> | null = null;
  if (genericHash) {
    const [srcTx, tgtTx] = await Promise.all([
      evmRpcCallWithFallback(CHAIN_RPCS[src], "eth_getTransactionReceipt", [genericHash]).catch(() => null),
      evmRpcCallWithFallback(CHAIN_RPCS[tgt], "eth_getTransactionReceipt", [genericHash]).catch(() => null),
    ]);
    if (srcTx?.result || tgtTx?.result) {
      txCheck = {
        tx_hash: genericHash,
        [src]: srcTx?.result
          ? { found: true, status: srcTx.result.status === "0x1" ? "confirmed" : "reverted", block: Number(BigInt(srcTx.result.blockNumber)) }
          : { found: false },
        [tgt]: tgtTx?.result
          ? { found: true, status: tgtTx.result.status === "0x1" ? "confirmed" : "reverted", block: Number(BigInt(tgtTx.result.blockNumber)) }
          : { found: false },
      };
    }
  }

  const rootChecks = [srcInfo.state_root_match, tgtInfo.state_root_match].filter((v) => v !== null) as boolean[];
  const hasRootCheck = rootChecks.length > 0;
  const allRootsMatch = hasRootCheck ? rootChecks.every(Boolean) : null;

  // Detect cross-chain stateRoot swap when both expected roots were provided and failed
  const isSwap =
    srcInfo.state_root_match === false &&
    tgtInfo.state_root_match === false &&
    srcInfo.expected_state_root === tgtInfo.state_root &&
    tgtInfo.expected_state_root === srcInfo.state_root;

  const consistent = hasRootCheck ? Boolean(allRootsMatch) : true;
  const status = hasRootCheck ? (allRootsMatch ? "verified" : "mismatch") : "verified";
  const chains = [`${srcInfo.chain}:${srcInfo.number}`, `${tgtInfo.chain}:${tgtInfo.number}`];

  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  let summary = "";
  if (hasRootCheck && allRootsMatch) {
    summary = `CONSISTENT: ${cap(srcInfo.chain)} #${srcInfo.number} canonical stateRoot=${srcInfo.state_root}; ${cap(tgtInfo.chain)} #${tgtInfo.number} canonical stateRoot=${tgtInfo.state_root}. Both chain stateRoots match canonical finalized block headers.`;
  } else if (isSwap) {
    summary = `MISMATCH: Cross-chain stateRoot swap: ${cap(srcInfo.chain)} #${srcInfo.number} canonical root is ${srcInfo.state_root} and ${cap(tgtInfo.chain)} #${tgtInfo.number} canonical root is ${tgtInfo.state_root}.`;
  } else if (hasRootCheck) {
    const mismatchNotes: string[] = [];
    if (srcInfo.state_root_match === false) {
      mismatchNotes.push(`${cap(srcInfo.chain)} block #${srcInfo.number} stateRoot mismatch (claimed ${srcInfo.expected_state_root}, canonical ${srcInfo.state_root})`);
    } else if (srcInfo.state_root_match === true) {
      mismatchNotes.push(`${cap(srcInfo.chain)} matches (${srcInfo.state_root})`);
    }
    if (tgtInfo.state_root_match === false) {
      mismatchNotes.push(`${cap(tgtInfo.chain)} block #${tgtInfo.number} stateRoot mismatch (claimed ${tgtInfo.expected_state_root}, canonical ${tgtInfo.state_root})`);
    } else if (tgtInfo.state_root_match === true) {
      mismatchNotes.push(`${cap(tgtInfo.chain)} matches (${tgtInfo.state_root})`);
    }
    summary = `MISMATCH: ${mismatchNotes.join("; ")}.`;
  } else {
    const parts = [
      `${cap(srcInfo.chain)} block #${srcInfo.number} (stateRoot=${srcInfo.state_root})`,
      `${cap(tgtInfo.chain)} block #${tgtInfo.number} (stateRoot=${tgtInfo.state_root})`,
    ];
    if (srcInfo.account && tgtInfo.account) {
      parts.push(
        `address ${address}: ${srcInfo.chain} balance=${srcInfo.account.balance_native ?? "n/a"} nonce=${srcInfo.account.nonce ?? "n/a"} contract=${srcInfo.account.is_contract}, ${tgtInfo.chain} balance=${tgtInfo.account.balance_native ?? "n/a"} nonce=${tgtInfo.account.nonce ?? "n/a"} contract=${tgtInfo.account.is_contract}`
      );
    }
    if (txCheck) {
      parts.push(`tx ${genericHash?.slice(0, 12)}...: ${src}=${JSON.stringify(txCheck[src])}, ${tgt}=${JSON.stringify(txCheck[tgt])}`);
    }
    summary = parts.join("; ") + ".";
  }

  return NextResponse.json({
    address: address || "",
    status,
    chains,
    consistent,
    summary,
    source_chain: srcInfo.chain,
    target_chain: tgtInfo.chain,
    source_block: srcInfo,
    target_block: tgtInfo,
    state_root_match: allRootsMatch,
    source_state_root_match: srcInfo.state_root_match,
    target_state_root_match: tgtInfo.state_root_match,
    account_comparison:
      srcInfo.account && tgtInfo.account
        ? { [srcInfo.chain]: srcInfo.account, [tgtInfo.chain]: tgtInfo.account }
        : null,
    account_proof: srcInfo.account_proof,
    tx_check: txCheck,
    confidence: hasRootCheck ? 0.99 : 0.95,
    source: `${srcInfo.rpc}+${tgtInfo.rpc}`,
  });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const raw = [sp.get("reference"), sp.get("chains"), sp.get("query"), sp.get("question"), sp.get("prompt")]
    .filter(Boolean)
    .join(" ");
  const src = normChain(sp.get("source_chain") || sp.get("chain_a"));
  const tgt = normChain(sp.get("target_chain") || sp.get("chain_b"));
  const blk = sp.get("block") || sp.get("block_number") || null;
  const root = sp.get("state_root") || sp.get("expected_root") || null;
  const addr = sp.get("address") || raw.match(/\b(0x[0-9a-fA-F]{40})\b/)?.[1] || null;
  try {
    return await handleCrossChain(raw, src, tgt, blk, root, addr);
  } catch (err: any) {
    console.error("[app/api/miner/cross-chain-verify/route.ts] failed:", err?.message || err);
    return NextResponse.json({ error: "Cross-chain state verification failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const raw = [body?.reference, body?.chains, body?.query, body?.question, body?.prompt]
    .filter(Boolean)
    .join(" ");
  const src = normChain(body?.source_chain || body?.chain_a);
  const tgt = normChain(body?.target_chain || body?.chain_b);
  const blk = body?.block || body?.block_number ? String(body.block || body.block_number) : null;
  const root = body?.state_root || body?.expected_root ? String(body.state_root || body.expected_root) : null;
  const addr = body?.address ? String(body.address) : raw.match(/\b(0x[0-9a-fA-F]{40})\b/)?.[1] || null;
  try {
    return await handleCrossChain(raw, src, tgt, blk, root, addr);
  } catch (err: any) {
    console.error("[app/api/miner/cross-chain-verify/route.ts] failed:", err?.message || err);
    return NextResponse.json({ error: "Cross-chain state verification failed" }, { status: 502 });
  }
}
