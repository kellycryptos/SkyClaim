export const CHAIN_RPCS: Record<string, { rpc: string; chainId: number; nativeSymbol: string }> = {
  ethereum: { rpc: "https://ethereum-rpc.publicnode.com", chainId: 1, nativeSymbol: "ETH" },
  mainnet: { rpc: "https://ethereum-rpc.publicnode.com", chainId: 1, nativeSymbol: "ETH" },
  eth: { rpc: "https://ethereum-rpc.publicnode.com", chainId: 1, nativeSymbol: "ETH" },
  base: { rpc: "https://base-rpc.publicnode.com", chainId: 8453, nativeSymbol: "ETH" },
  arbitrum: { rpc: "https://arbitrum-one-rpc.publicnode.com", chainId: 42161, nativeSymbol: "ETH" },
  optimism: { rpc: "https://optimism-rpc.publicnode.com", chainId: 10, nativeSymbol: "ETH" },
  polygon: { rpc: "https://polygon-bor-rpc.publicnode.com", chainId: 137, nativeSymbol: "POL" },
  matic: { rpc: "https://polygon-bor-rpc.publicnode.com", chainId: 137, nativeSymbol: "POL" },
  bsc: { rpc: "https://bsc-rpc.publicnode.com", chainId: 56, nativeSymbol: "BNB" },
  avalanche: { rpc: "https://avalanche-c-chain-rpc.publicnode.com", chainId: 43114, nativeSymbol: "AVAX" },
  sepolia: { rpc: "https://ethereum-sepolia-rpc.publicnode.com", chainId: 11155111, nativeSymbol: "ETH" },
  "base-sepolia": { rpc: "https://sepolia.base.org", chainId: 84532, nativeSymbol: "ETH" },
};

export function resolveChainRpc(chainRaw?: string) {
  const key = (chainRaw || "ethereum").trim().toLowerCase();
  return { key, ...(CHAIN_RPCS[key] || CHAIN_RPCS.ethereum) };
}

export async function evmRpcCall(rpcUrl: string, method: string, params: any[]) {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || "RPC error");
  return j.result;
}
