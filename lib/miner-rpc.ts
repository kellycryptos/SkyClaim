export const CHAIN_RPCS: Record<string, { rpc: string; fallbacks: string[]; chainId: number; nativeSymbol: string }> = {
  ethereum: {
    rpc: "https://ethereum-rpc.publicnode.com",
    fallbacks: ["https://eth.llamarpc.com", "https://eth.drpc.org", "https://1rpc.io/eth"],
    chainId: 1,
    nativeSymbol: "ETH",
  },
  mainnet: {
    rpc: "https://ethereum-rpc.publicnode.com",
    fallbacks: ["https://eth.llamarpc.com", "https://eth.drpc.org", "https://1rpc.io/eth"],
    chainId: 1,
    nativeSymbol: "ETH",
  },
  eth: {
    rpc: "https://ethereum-rpc.publicnode.com",
    fallbacks: ["https://eth.llamarpc.com", "https://eth.drpc.org", "https://1rpc.io/eth"],
    chainId: 1,
    nativeSymbol: "ETH",
  },
  base: {
    rpc: "https://base-rpc.publicnode.com",
    fallbacks: ["https://mainnet.base.org", "https://base.llamarpc.com", "https://base.drpc.org"],
    chainId: 8453,
    nativeSymbol: "ETH",
  },
  arbitrum: {
    rpc: "https://arbitrum-one-rpc.publicnode.com",
    fallbacks: ["https://arb1.arbitrum.io/rpc", "https://arbitrum.llamarpc.com", "https://arbitrum.drpc.org"],
    chainId: 42161,
    nativeSymbol: "ETH",
  },
  optimism: {
    rpc: "https://optimism-rpc.publicnode.com",
    fallbacks: ["https://mainnet.optimism.io", "https://optimism.llamarpc.com", "https://optimism.drpc.org"],
    chainId: 10,
    nativeSymbol: "ETH",
  },
  polygon: {
    rpc: "https://polygon-bor-rpc.publicnode.com",
    fallbacks: ["https://polygon-rpc.com", "https://polygon.llamarpc.com", "https://polygon.drpc.org"],
    chainId: 137,
    nativeSymbol: "POL",
  },
  matic: {
    rpc: "https://polygon-bor-rpc.publicnode.com",
    fallbacks: ["https://polygon-rpc.com", "https://polygon.llamarpc.com", "https://polygon.drpc.org"],
    chainId: 137,
    nativeSymbol: "POL",
  },
  bsc: {
    rpc: "https://bsc-rpc.publicnode.com",
    fallbacks: ["https://bsc-dataseed.binance.org", "https://bsc.drpc.org"],
    chainId: 56,
    nativeSymbol: "BNB",
  },
  avalanche: {
    rpc: "https://avalanche-c-chain-rpc.publicnode.com",
    fallbacks: ["https://api.avax.network/ext/bc/C/rpc", "https://avalanche.drpc.org"],
    chainId: 43114,
    nativeSymbol: "AVAX",
  },
  linea: {
    rpc: "https://linea-rpc.publicnode.com",
    fallbacks: ["https://rpc.linea.build", "https://1rpc.io/linea"],
    chainId: 59144,
    nativeSymbol: "ETH",
  },
  scroll: {
    rpc: "https://scroll-rpc.publicnode.com",
    fallbacks: ["https://rpc.scroll.io", "https://1rpc.io/scroll"],
    chainId: 534352,
    nativeSymbol: "ETH",
  },
  gnosis: {
    rpc: "https://gnosis-rpc.publicnode.com",
    fallbacks: ["https://rpc.gnosischain.com", "https://1rpc.io/gnosis"],
    chainId: 100,
    nativeSymbol: "xDAI",
  },
  celo: {
    rpc: "https://forno.celo.org",
    fallbacks: ["https://1rpc.io/celo"],
    chainId: 42220,
    nativeSymbol: "CELO",
  },
  zksync: {
    rpc: "https://mainnet.era.zksync.io",
    fallbacks: ["https://1rpc.io/zksync2-era"],
    chainId: 324,
    nativeSymbol: "ETH",
  },
  sonic: {
    rpc: "https://rpc.soniclabs.com",
    fallbacks: ["https://sonic-rpc.publicnode.com"],
    chainId: 146,
    nativeSymbol: "S",
  },
  sepolia: {
    rpc: "https://ethereum-sepolia-rpc.publicnode.com",
    fallbacks: ["https://sepolia.drpc.org", "https://1rpc.io/sepolia"],
    chainId: 11155111,
    nativeSymbol: "ETH",
  },
  "base-sepolia": {
    rpc: "https://sepolia.base.org",
    fallbacks: ["https://base-sepolia-rpc.publicnode.com"],
    chainId: 84532,
    nativeSymbol: "ETH",
  },
};

export function resolveChainRpc(chainRaw?: string) {
  const clean = (chainRaw || "ethereum").trim().toLowerCase();
  let key = "ethereum";
  if (clean.includes("base-sepolia") || clean.includes("base sepolia")) key = "base-sepolia";
  else if (clean.includes("sepolia")) key = "sepolia";
  else if (clean.includes("arbitrum") || /\barb\b/.test(clean)) key = "arbitrum";
  else if (clean.includes("optimism") || /\bop\b/.test(clean)) key = "optimism";
  else if (clean.includes("polygon") || clean.includes("matic")) key = "polygon";
  else if (clean.includes("base")) key = "base";
  else if (clean.includes("bsc") || clean.includes("bnb") || clean.includes("binance")) key = "bsc";
  else if (clean.includes("avalanche") || clean.includes("avax")) key = "avalanche";
  else if (clean.includes("linea")) key = "linea";
  else if (clean.includes("scroll")) key = "scroll";
  else if (clean.includes("gnosis") || clean.includes("xdai")) key = "gnosis";
  else if (clean.includes("celo")) key = "celo";
  else if (clean.includes("zksync") || clean.includes("era")) key = "zksync";
  else if (clean.includes("sonic")) key = "sonic";
  else if (CHAIN_RPCS[clean]) key = clean;
  return { key, ...(CHAIN_RPCS[key] || CHAIN_RPCS.ethereum) };
}

export async function evmRpcCall(rpcUrl: string, method: string, params: any[]) {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(7000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || "RPC error");
  return j.result;
}

export async function evmRpcCallWithFallback(
  net: { rpc: string; fallbacks?: string[] },
  method: string,
  params: any[]
): Promise<{ result: any; rpcUsed: string }> {
  const urls = [net.rpc, ...(net.fallbacks || [])];
  let lastErr: Error | null = null;
  for (const url of urls) {
    try {
      const result = await evmRpcCall(url, method, params);
      return { result, rpcUsed: url };
    } catch (err: any) {
      lastErr = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastErr || new Error("All RPC endpoints failed");
}

export function formatWeiDecimal(wei: bigint, decimals = 18): string {
  const neg = wei < BigInt(0);
  const abs = neg ? -wei : wei;
  const base = BigInt(10) ** BigInt(decimals);
  const whole = abs / base;
  const frac = (abs % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole}${frac ? `.${frac}` : ""}`;
}
