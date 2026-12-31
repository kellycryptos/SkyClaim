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
  },
  base: {
    USDC: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    WETH: "0x4200000000000000000000000000000000000006",
    DAI: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb",
    CBBTC: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf",
  },
  arbitrum: {
    USDC: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    USDT: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
    ARB: "0x912CE59144191C1204E64559FE8253a0e49E6548",
    WETH: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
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
    // Dynamic string (offset + len + bytes)
    if (hex.length > 130) {
      const lenHex = hex.slice(66, 130);
      const len = Number(BigInt("0x" + lenHex));
      if (len > 0 && len <= 64) {
        const bytesHex = hex.slice(130, 130 + len * 2);
        return Buffer.from(bytesHex, "hex").toString("utf8").replace(/[^\x20-\x7E]/g, "").trim() || null;
      }
    }
    // Fixed bytes32 fallback (e.g. MKR)
    const stripped = hex.slice(2).replace(/00+$/, "");
    return Buffer.from(stripped, "hex").toString("utf8").replace(/[^\x20-\x7E]/g, "").trim() || null;
  } catch {
    return null;
  }
}

function balanceOfData(addr: string): string {
  return "0x70a08231" + addr.slice(2).toLowerCase().padStart(64, "0");
}

async function handleSupply(tokenRaw: string, chainRaw: string, questionRaw: string) {
  const combined = `${tokenRaw} ${chainRaw} ${questionRaw}`.trim();
  const net = resolveChainRpc(
    chainRaw ||
      (/\bbase\b/i.test(combined)
        ? "base"
        : /\barbitrum\b/i.test(combined)
          ? "arbitrum"
          : /\boptimism\b/i.test(combined)
            ? "optimism"
            : /\bpolygon\b/i.test(combined)
              ? "polygon"
              : /\blinea\b/i.test(combined)
                ? "linea"
                : /\bscroll\b/i.test(combined)
                  ? "scroll"
                  : /\bgnosis\b/i.test(combined)
                    ? "gnosis"
                    : /\bcelo\b/i.test(combined)
                      ? "celo"
                      : "ethereum")
  );

  let contract = combined.match(/\b(0x[0-9a-fA-F]{40})\b/)?.[1] || "";
  if (!contract) {
    const chainTokens = KNOWN_TOKENS[net.key] || KNOWN_TOKENS.ethereum;
    const explicitSym = tokenRaw.trim().toUpperCase();
    if (explicitSym && chainTokens[explicitSym]) {
      contract = chainTokens[explicitSym];
    } else {
      for (const [sym, addr] of Object.entries(chainTokens)) {
        if (new RegExp(`\\b${sym}\\b`, "i").test(combined)) {
          contract = addr;
          break;
        }
      }
    }
  }

  if (!/^0x[0-9a-fA-F]{40}$/.test(contract)) {
    return NextResponse.json(
      { status: "error", error: "Provide an ERC-20 contract address (0x...) or supported token symbol (e.g. USDC, USDT, DAI, WETH, UNI, AAVE)." },
      { status: 400 }
    );
  }

  const [supRes, decRes, symRes, deadRes, zeroRes, blkRes] = await Promise.all([
    evmRpcCallWithFallback(net, "eth_call", [{ to: contract, data: "0x18160ddd" }, "latest"]), // totalSupply()
    evmRpcCallWithFallback(net, "eth_call", [{ to: contract, data: "0x313ce567" }, "latest"]).catch(() => null), // decimals()
    evmRpcCallWithFallback(net, "eth_call", [{ to: contract, data: "0x95d89b41" }, "latest"]).catch(() => null), // symbol()
    evmRpcCallWithFallback(net, "eth_call", [{ to: contract, data: balanceOfData(DEAD_ADDR) }, "latest"]).catch(() => null),
    evmRpcCallWithFallback(net, "eth_call", [{ to: contract, data: balanceOfData(ZERO_ADDR) }, "latest"]).catch(() => null),
    evmRpcCallWithFallback(net, "eth_blockNumber", []).catch(() => null),
  ]);

  if (!supRes?.result || supRes.result === "0x") {
    return NextResponse.json({ status: "not_found", summary: `Contract ${contract} on ${net.key} did not return totalSupply().` }, { status: 404 });
  }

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

  return NextResponse.json({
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
  });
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
