import { NextRequest, NextResponse } from "next/server";
import { evmRpcCallWithFallback, formatWeiDecimal, resolveChainRpc } from "@/lib/miner-rpc";

export const dynamic = "force-dynamic";

const DEAD_ADDR = "0x000000000000000000000000000000000000dead";
const ZERO_ADDR = "0x0000000000000000000000000000000000000000";

const KNOWN_TOKENS: Record<string, Record<string, string>> = {
  ethereum: {
    USDC: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    USDT: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    DAI: "0x6B175474E89094C44Da98b954EedeAC495271d0F",
    WETH: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
    WBTC: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599",
    LINK: "0x514910771AF9Ca656af840dff83E8264EcF986CA",
    UNI: "0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984",
    AAVE: "0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9",
    STETH: "0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84",
    WSTETH: "0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0",
    USDE: "0x4c9EDD5852cd905f086C759E8383e09bff1E68B3",
    PYUSD: "0x6c3ea9036406852006290770BEdFcAbA0e23A0e8",
    MKR: "0x9f8F72aA9304c8B593d555F12eF6589cC3A579A2",
    LDO: "0x5A98FcBEA516Cf06857215779Fd812CA3beF1B32",
    CRV: "0xD533a949740bb3306d119CC777fa900bA034cd52",
    SHIB: "0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE",
    PEPE: "0x6982508145454Ce325dDbE47a25d4ec3d2311933",
    ENS: "0xC18360217D8F7Ab5e7c516566761Ea12Ce7F9D72",
    SNX: "0xC011a73ee8576Fb46F5E1c5751cA3B9Fe0af2a6F",
    COMP: "0xc00e94Cb662C3520282E6f5717214004A7f26888",
    PENDLE: "0x808507121B80c02388fAd14726482e061B3da827",
    EIGEN: "0xec53bF9167f50cDEB3Ae105f56099aaaB9061F83",
    ONDO: "0xfAbA6f8e4a5E8Ab82F62fe7C39859FA577269BE3",
    GRT: "0xc944E90C64B2c07662A292be6244BDf05Cda44a7",
    PAXG: "0x45804880De22913dAFE09f4980848ECE6EcbAf78",
    FXS: "0x3432B6A60D23Ca0dFCa7761B7ab56459D9C964D0",
    RPL: "0xD33526068D116cE69F19A9ee46F0bd304F21A51f",
  },
  base: {
    USDC: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    WETH: "0x4200000000000000000000000000000000000006",
    DAI: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb",
    CBBTC: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf",
    AERO: "0x940181a94A35A4569E4529A3CDfB74e38FD98631",
  },
  arbitrum: {
    USDC: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    USDT: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
    ARB: "0x912CE59144191C1204E64559FE8253a0e49E6548",
    WETH: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
    GMX: "0xfc5A1A6EB076a2C7aD06eD22C90d7E710E35ad0a",
  },
  optimism: {
    USDC: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
    OP: "0x4200000000000000000000000000000000000042",
    WETH: "0x4200000000000000000000000000000000000006",
  },
  polygon: {
    USDC: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
    USDT: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    WETH: "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619",
  },
};

function decodeAbiString(hex: unknown): string | null {
  if (typeof hex !== "string" || !hex.startsWith("0x") || hex.length < 66) return null;
  try {
    if (hex.length > 130) {
      const lenHex = hex.slice(66, 130);
      const len = Number(BigInt("0x" + lenHex));
      if (len > 0 && len <= 64) {
        const bytesHex = hex.slice(130, 130 + len * 2);
        return Buffer.from(bytesHex, "hex").toString("utf8").replace(/[^\x20-\x7E]/g, "").trim() || null;
      }
    }
    const stripped = hex.slice(2).replace(/00+$/, "");
    return Buffer.from(stripped, "hex").toString("utf8").replace(/[^\x20-\x7E]/g, "").trim() || null;
  } catch {
    return null;
  }
}

function balanceOfData(addr: string): string {
  return "0x70a08231" + addr.slice(2).toLowerCase().padStart(64, "0");
}

function detectChain(text: string): string | null {
  const checks: Array<[RegExp, string]> = [
    [/\bbase[- ]sepolia\b/i, "base-sepolia"],
    [/\bsepolia\b/i, "sepolia"],
    [/\bbase\b/i, "base"],
    [/\barbitrum\b|\barb\b/i, "arbitrum"],
    [/\boptimism\b|\bop mainnet\b/i, "optimism"],
    [/\bpolygon\b|\bmatic\b/i, "polygon"],
    [/\bbsc\b|\bbnb chain\b|\bbinance smart chain\b/i, "bsc"],
    [/\bavalanche\b|\bavax\b/i, "avalanche"],
    [/\blinea\b/i, "linea"],
    [/\bscroll\b/i, "scroll"],
    [/\bgnosis\b|\bxdai\b/i, "gnosis"],
    [/\bcelo\b/i, "celo"],
    [/\bzksync\b/i, "zksync"],
    [/\bsonic\b/i, "sonic"],
    [/\bethereum\b|\bmainnet\b/i, "ethereum"],
  ];
  for (const [re, name] of checks) {
    if (re.test(text)) return name;
  }
  return null;
}

async function readOnChainSupply(chainKey: string, contract: string) {
  const net = resolveChainRpc(chainKey);
  const supRes = await evmRpcCallWithFallback(net, "eth_call", [{ to: contract, data: "0x18160ddd" }, "latest"]).catch(() => null);
  if (!supRes?.result || supRes.result === "0x" || supRes.result.length < 66) return null;

  const [decRes, symRes, deadRes, zeroRes, blkRes] = await Promise.all([
    evmRpcCallWithFallback(net, "eth_call", [{ to: contract, data: "0x313ce567" }, "latest"]).catch(() => null),
    evmRpcCallWithFallback(net, "eth_call", [{ to: contract, data: "0x95d89b41" }, "latest"]).catch(() => null),
    evmRpcCallWithFallback(net, "eth_call", [{ to: contract, data: balanceOfData(DEAD_ADDR) }, "latest"]).catch(() => null),
    evmRpcCallWithFallback(net, "eth_call", [{ to: contract, data: balanceOfData(ZERO_ADDR) }, "latest"]).catch(() => null),
    evmRpcCallWithFallback(net, "eth_blockNumber", []).catch(() => null),
  ]);

  const totalRaw = BigInt(supRes.result);
  const decimals = decRes?.result && /^0x[0-9a-fA-F]{1,64}$/.test(decRes.result) ? Math.min(36, Number(BigInt(decRes.result))) : 18;
  const symbol = decodeAbiString(symRes?.result) || "ERC20";
  const deadRaw = deadRes?.result && /^0x[0-9a-fA-F]{1,66}$/.test(deadRes.result) ? BigInt(deadRes.result) : BigInt(0);
  const zeroRaw = zeroRes?.result && /^0x[0-9a-fA-F]{1,66}$/.test(zeroRes.result) ? BigInt(zeroRes.result) : BigInt(0);
  const burnedRaw = deadRaw + zeroRaw;
  const netCircRaw = totalRaw > burnedRaw ? totalRaw - burnedRaw : BigInt(0);
  const blockNum = blkRes?.result ? Number(BigInt(blkRes.result)) : null;

  const totalStr = formatWeiDecimal(totalRaw, decimals);
  const burnedStr = formatWeiDecimal(burnedRaw, decimals);
  const netCircStr = formatWeiDecimal(netCircRaw, decimals);
  const summary =
    `On ${net.key}${blockNum ? ` (block #${blockNum})` : ""}, ${symbol} (${contract}) ` +
    `totalSupply=${totalStr}, burned(dead+zero)=${burnedStr}, circulating_ex_burn=${netCircStr} (decimals=${decimals}).`;

  return {
    status: "ok",
    chain: net.key,
    block: blockNum,
    contract_address: contract,
    symbol,
    decimals,
    total_supply: totalStr,
    total_supply_raw: totalRaw.toString(),
    burned_supply: burnedStr,
    burned_dead_raw: deadRaw.toString(),
    burned_zero_raw: zeroRaw.toString(),
    circulating_ex_burn: netCircStr,
    summary,
    answer: summary,
    source: supRes.rpcUsed,
    as_of: new Date().toISOString(),
  };
}

async function lookupCoinGeckoSupply(query: string) {
  const skip = new Set(["TOKEN", "TOTAL", "SUPPLY", "VERIFY", "CHECK", "BURN", "BURNED", "MINTED", "CHAIN", "WHAT", "HOW", "MUCH", "MANY", "THE", "FOR", "AND", "CURRENT", "CIRCULATING", "EXACT", "LIVE"]);
  const rawTokens = query.match(/\b[A-Za-z][A-Za-z0-9-]{1,18}\b/g) || [];
  const candidate = rawTokens.find((t) => /^[A-Z0-9]{2,8}$/.test(t) && !skip.has(t)) || rawTokens.find((t) => !skip.has(t.toUpperCase()));
  if (!candidate) return null;

  const sRes = await fetch(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(candidate)}`, {
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  }).catch(() => null);
  if (!sRes || !sRes.ok) return null;
  const sData = await sRes.json().catch(() => null);
  const topCoin = Array.isArray(sData?.coins) ? sData.coins[0] : null;
  if (!topCoin?.id) return null;

  const cRes = await fetch(
    `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(topCoin.id)}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`,
    { signal: AbortSignal.timeout(5500), cache: "no-store" }
  ).catch(() => null);
  if (!cRes || !cRes.ok) return null;
  const coin = await cRes.json().catch(() => null);
  const md = coin?.market_data;
  if (!md) return null;
  const total = md.total_supply ?? null;
  const circ = md.circulating_supply ?? null;
  const max = md.max_supply ?? null;
  const sym = String(coin.symbol || topCoin.symbol || "").toUpperCase();
  const summary =
    `${coin.name} (${sym}) supply via CoinGecko: circulating=${circ !== null ? Number(circ).toLocaleString("en-US") : "n/a"}, ` +
    `total_supply=${total !== null ? Number(total).toLocaleString("en-US") : "n/a"}, ` +
    `max_supply=${max !== null ? Number(max).toLocaleString("en-US") : "uncapped/n/a"}.`;

  return {
    status: "ok",
    symbol: sym,
    name: coin.name,
    circulating_supply: circ !== null ? String(circ) : null,
    total_supply: total !== null ? String(total) : null,
    max_supply: max !== null ? String(max) : null,
    summary,
    answer: summary,
    source: "coingecko-api",
    as_of: new Date().toISOString(),
  };
}

async function handleSupply(tokenRaw: string, chainRaw: string, questionRaw: string) {
  const combined = `${tokenRaw} ${chainRaw} ${questionRaw}`.trim();
  const explicitChain = chainRaw.trim() ? resolveChainRpc(chainRaw).key : detectChain(combined);
  const addrMatch = combined.match(/\b(0x[0-9a-fA-F]{40})\b/)?.[1];

  if (addrMatch) {
    const candidateChains = explicitChain
      ? [explicitChain, ...["ethereum", "base", "arbitrum", "optimism", "polygon", "bsc"].filter((c) => c !== explicitChain)]
      : ["ethereum", "base", "arbitrum", "optimism", "polygon", "bsc", "avalanche", "linea", "scroll", "gnosis"];
    for (const c of candidateChains) {
      const hit = await readOnChainSupply(c, addrMatch);
      if (hit) return NextResponse.json(hit);
    }
    const summary = `Contract ${addrMatch} did not return ERC-20 totalSupply() across checked EVM chains (${candidateChains.slice(0, 6).join(", ")}).`;
    return NextResponse.json({ status: "not_found", contract_address: addrMatch, summary, answer: summary, source: "evm-rpc-multichain" });
  }

  const targetChain = explicitChain || "ethereum";
  const chainTokens = KNOWN_TOKENS[targetChain] || KNOWN_TOKENS.ethereum;
  const explicitSym = tokenRaw.trim().replace(/^\$/, "").toUpperCase();
  let matchedAddr = explicitSym && chainTokens[explicitSym] ? chainTokens[explicitSym] : "";
  if (!matchedAddr) {
    for (const [sym, addr] of Object.entries(chainTokens)) {
      if (new RegExp(`\\b${sym}\\b`, "i").test(combined)) {
        matchedAddr = addr;
        break;
      }
    }
  }
  if (matchedAddr) {
    const hit = await readOnChainSupply(targetChain, matchedAddr);
    if (hit) return NextResponse.json(hit);
  }

  const cg = await lookupCoinGeckoSupply(tokenRaw.trim() || questionRaw);
  if (cg) return NextResponse.json(cg);

  const summary = `Could not identify a supported token contract or CoinGecko ticker in "${combined.slice(0, 80)}".`;
  return NextResponse.json({ status: "not_found", summary, answer: summary, source: "evm-rpc+coingecko" });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const token = sp.get("token") || sp.get("address") || sp.get("contract") || sp.get("symbol") || "";
  const chain = sp.get("chain") || "";
  const q = sp.get("question") || sp.get("query") || sp.get("prompt") || sp.get("q") || "";
  if (!token.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing token, address, or question parameter." }, { status: 400 });
  }
  try {
    return await handleSupply(token, chain, q);
  } catch (err: any) {
    console.error("[token-supply] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "Token supply verification failed." }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const token = String(body?.token || body?.address || body?.contract || body?.symbol || "");
  const chain = String(body?.chain || "");
  const q = String(body?.question || body?.query || body?.prompt || body?.q || "");
  if (!token.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing token, address, or question field." }, { status: 400 });
  }
  try {
    return await handleSupply(token, chain, q);
  } catch (err: any) {
    console.error("[token-supply] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "Token supply verification failed." }, { status: 502 });
  }
}
