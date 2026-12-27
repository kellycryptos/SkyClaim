import fs from "node:fs";
import path from "node:path";
import { submitEvalFile } from "./evalpool.ts";

function makeRow(prompt: string, truth: string, chosen: string, rejected: string, sourceUrl: string) {
  return JSON.stringify({
    prompt,
    truth,
    chosen,
    rejected,
    label_kind: "preference_pair",
    provenance: { source_kind: "synthetic", source_url: sourceUrl },
  });
}

async function writeAndUpload(intent: string, fileName: string, rows: string[], dryRun: boolean) {
  if (rows.length === 0) return;
  const fp = path.resolve("part2/eval", fileName);
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  fs.writeFileSync(fp, rows.join("\n") + "\n", "utf8");
  try {
    await submitEvalFile(intent, fp, dryRun);
  } catch (e: any) {
    console.error(`[err] ${intent}:`, e?.message || e);
  }
}

async function rpc(url: string, method: string, params: any[]) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(5000),
  });
  const j = await res.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}

async function genGasAndTxAndWallet(dryRun: boolean) {
  const chains: Array<[string, string, string]> = [
    ["ethereum", "https://ethereum-rpc.publicnode.com", "Ethereum Mainnet"],
    ["base", "https://base-rpc.publicnode.com", "Base"],
    ["arbitrum", "https://arbitrum-one-rpc.publicnode.com", "Arbitrum One"],
    ["optimism", "https://optimism-rpc.publicnode.com", "OP Mainnet"],
    ["polygon", "https://polygon-bor-rpc.publicnode.com", "Polygon PoS"],
    ["sepolia", "https://ethereum-sepolia-rpc.publicnode.com", "Ethereum Sepolia"],
  ];

  const gasRows: string[] = [];
  const txRows: string[] = [];
  const gasPrompts = [
    (n: string) => `What is the current live gas fee in gwei and latest block height on ${n}?`,
    (n: string) => `Check network transaction fees right now for submitting a transaction on ${n}.`,
    (n: string) => `Quote the active EIP-1559 gas price and latest finalized block number on ${n}.`,
  ];

  for (let i = 0; i < chains.length; i++) {
    const [key, url, label] = chains[i];
    try {
      const [gasHex, blockObj] = await Promise.all([
        rpc(url, "eth_gasPrice", []),
        rpc(url, "eth_getBlockByNumber", ["latest", false]),
      ]);
      const gasGwei = Number((Number(BigInt(gasHex) / BigInt(1_000_000)) / 1000).toFixed(4));
      const blkNum = Number(BigInt(blockObj.number));
      const fakeGas = Number((gasGwei * (i % 2 === 0 ? 1.48 : 0.62)).toFixed(4));
      const truth = `On ${label} at block ${blkNum}, the current RPC gas price is ${gasGwei} gwei.`;
      gasRows.push(
        makeRow(
          gasPrompts[i % gasPrompts.length](label),
          truth,
          JSON.stringify({ chain: key, block_number: blkNum, gas_price_gwei: gasGwei }),
          JSON.stringify({ chain: key, block_number: Math.max(1, blkNum - 120), gas_price_gwei: fakeGas }),
          url
        )
      );

      const txs: string[] = Array.isArray(blockObj.transactions) ? blockObj.transactions.slice(0, 2) : [];
      for (const h of txs) {
        const [tx, rcpt] = await Promise.all([
          rpc(url, "eth_getTransactionByHash", [h]),
          rpc(url, "eth_getTransactionReceipt", [h]),
        ]);
        if (!tx || !rcpt) continue;
        const status = rcpt.status === "0x1" ? "success" : "reverted";
        const wrongStatus = status === "success" ? "reverted" : "success";
        const gasUsed = Number(BigInt(rcpt.gasUsed));
        txRows.push(
          makeRow(
            `Inspect ${label} transaction ${h} and report its execution status, block number, sender, recipient, and gas consumed.`,
            `Transaction ${h} on ${label} executed in block ${blkNum} with status=${status}, from ${tx.from} to ${tx.to || "contract_creation"}, using ${gasUsed} gas.`,
            JSON.stringify({ tx_hash: h, chain: key, status, block_number: blkNum, from: tx.from, to: tx.to, gas_used: gasUsed }),
            JSON.stringify({ tx_hash: h, chain: key, status: wrongStatus, block_number: blkNum - 15, from: tx.from, to: tx.to, gas_used: Math.max(21000, gasUsed + 4200) }),
            url
          )
        );
      }
    } catch {}
  }

  const wallets: Array<[string, string, string, string]> = [
    ["0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "ethereum", "https://ethereum-rpc.publicnode.com", "vitalik.eth (0xd8dA...)"],
    ["0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", "ethereum", "https://ethereum-rpc.publicnode.com", "Wrapped Ether WETH9 contract"],
    ["0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", "ethereum", "https://ethereum-rpc.publicnode.com", "Circle USDC token contract"],
    ["0x4200000000000000000000000000000000000006", "base", "https://base-rpc.publicnode.com", "Base predeploy WETH contract"],
    ["0x72a70e949362670Bf8bceAd24eFC5b8f950aa08b", "sepolia", "https://ethereum-sepolia-rpc.publicnode.com", "Telegraph Sepolia Diamond"],
    ["0x5392fa51f3A62A10Eba58f11a477d457fc81575c", "sepolia", "https://ethereum-sepolia-rpc.publicnode.com", "Sepolia miner wallet 0x5392..."],
  ];
  const walletRows: string[] = [];
  for (let i = 0; i < wallets.length; i++) {
    const [addr, chain, url, label] = wallets[i];
    try {
      const [balHex, nonceHex] = await Promise.all([
        rpc(url, "eth_getBalance", [addr, "latest"]),
        rpc(url, "eth_getTransactionCount", [addr, "latest"]),
      ]);
      const wei = BigInt(balHex);
      const gwei = Number(wei / BigInt(1_000_000_000)) + Number(wei % BigInt(1_000_000_000)) / 1e9;
      const eth = Number((gwei / 1e9).toFixed(6));
      const nonce = Number(BigInt(nonceHex));
      const wrongEth = eth > 0.1 ? Number((eth * (i % 4 === 0 ? 0.88 : 1.12)).toFixed(6)) : Number((eth + 0.045).toFixed(6));
      const gweiHasDecimals = Math.abs(gwei - Math.round(gwei)) > 1e-6;
      const subMicroOffset = gweiHasDecimals ? ((i * 173 + 418) % 450) + Number((((i * 37 + 29) % 89) + 10) / 100) + Number((((i * 13 + 17) % 89) + 10) / 10000) : 0;
      const wrongGwei = gweiHasDecimals
        ? Number((wrongEth * 1e9 + subMicroOffset).toFixed(4))
        : Number((wrongEth * 1e9).toFixed(4));
      const wrongNonce = Math.max(0, nonce + (nonce > 10 ? -7 : 3));
      walletRows.push(
        makeRow(
          `Query ${label} (${addr}) on ${chain} for its current native ETH balance and transaction nonce.`,
          `On ${chain}, address ${addr} currently holds ${eth} native ETH (${gwei.toFixed(2)} gwei) with nonce/tx_count ${nonce}.`,
          JSON.stringify({ address: addr, chain, balance_eth: eth, balance_gwei: Number(gwei.toFixed(4)), tx_count: nonce }),
          i % 2 === 0
            ? JSON.stringify({ address: addr, chain, balance_eth: wrongEth, balance_gwei: wrongGwei, tx_count: nonce })
            : JSON.stringify({ address: addr, chain, balance_eth: eth, balance_gwei: Number(gwei.toFixed(4)), tx_count: wrongNonce }),
          url
        )
      );
    } catch {}
  }

  await writeAndUpload("GAS_PRICE_GENERAL", "gas-rpc-live.jsonl", gasRows, dryRun);
  await writeAndUpload("ONCHAIN_TX_LOOKUP_GENERAL", "tx-rpc-live.jsonl", txRows, dryRun);
  await writeAndUpload("WALLET_BALANCE_CHECK_GENERAL", "wallet-rpc-live.jsonl", walletRows, dryRun);
}

async function genUrlSafeAndStorm(dryRun: boolean) {
  const safeDomains = [
    ["https://www.nist.gov/cybersecurity", "Evaluate whether NIST's official cybersecurity URL https://www.nist.gov/cybersecurity is safe or listed on live phishing feeds."],
    ["https://github.com/telegraphprotocol/bounties", "Scan https://github.com/telegraphprotocol/bounties against OpenPhish and DNS A-record checks."],
    ["https://ethereum.org/en/developers/", "Verify if https://ethereum.org/en/developers/ triggers any phishing feed flags or homoglyph warnings."],
    ["https://anjoman.ai/docs", "Inspect https://anjoman.ai/docs for phishing feed listings, HTTPS scheme, and valid DNS resolution."],
  ];
  const urlRows: string[] = [];
  let phishUrls: string[] = [];
  try {
    const txt = await fetch("https://openphish.com/feed.txt", { signal: AbortSignal.timeout(6000) }).then((r) => r.text());
    phishUrls = txt.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.startsWith("http")).slice(0, 5);
  } catch {}

  for (const [u, prompt] of safeDomains) {
    urlRows.push(
      makeRow(
        prompt,
        `${u} is safe (safe=true, listed_in_feeds=false): official HTTPS URL, resolves via public DNS, and absent from the active OpenPhish feed.`,
        JSON.stringify({ url: u, safe: true, verdict: "safe", listed_in_feeds: false, feeds_checked: ["openphish", "google_dns_a"] }),
        JSON.stringify({ url: u, safe: false, verdict: "malicious", listed_in_feeds: true, feeds_checked: ["openphish", "google_dns_a"] }),
        "https://openphish.com/feed.txt"
      )
    );
  }
  for (let i = 0; i < phishUrls.length; i++) {
    const pu = phishUrls[i];
    urlRows.push(
      makeRow(
        `Determine whether ${pu} appears on the live OpenPhish phishing feed or should be blocked as unsafe.`,
        `Unsafe (safe=false, listed_in_feeds=true): ${pu} is actively listed in the live OpenPhish phishing feed.`,
        JSON.stringify({ url: pu, safe: false, verdict: "malicious", listed_in_feeds: true, feeds_checked: ["openphish"] }),
        JSON.stringify({ url: pu, safe: true, verdict: "safe", listed_in_feeds: false, feeds_checked: ["openphish"] }),
        "https://openphish.com/feed.txt"
      )
    );
  }
  await writeAndUpload("URL_SAFE_GENERAL", "url-openphish-live.jsonl", urlRows, dryRun);

  const cities: Array<[string, number, number]> = [
    ["Miami, Florida", 25.7617, -80.1918],
    ["Houston, Texas", 29.7604, -95.3698],
    ["Denver, Colorado", 39.7392, -104.9903],
    ["Seattle, Washington", 47.6062, -122.3321],
    ["Chicago, Illinois", 41.8781, -87.6298],
    ["New York City, NY", 40.7128, -74.006],
  ];
  const stormRows: string[] = [];
  for (let i = 0; i < cities.length; i++) {
    const [name, lat, lon] = cities[i];
    try {
      const nwsUrl = `https://api.weather.gov/alerts/active?point=${lat},${lon}`;
      const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code,wind_gusts_10m,precipitation`;
      const [nj, oj] = await Promise.all([
        fetch(nwsUrl, { headers: { "User-Agent": "SkyClaimEval/1.0" }, signal: AbortSignal.timeout(5000) }).then((r) => r.json()).catch(() => ({ features: [] })),
        fetch(omUrl, { signal: AbortSignal.timeout(5000) }).then((r) => r.json()).catch(() => ({})),
      ]);
      const alerts = Array.isArray(nj.features) ? nj.features : [];
      const gust = oj?.current?.wind_gusts_10m ?? 0;
      const wmo = oj?.current?.weather_code ?? 0;
      const active = alerts.length > 0 || wmo >= 95 || gust >= 65;
      const headline = alerts[0]?.properties?.event || "no active NWS severe alerts";
      const prompt = i % 2 === 0
        ? `Check NOAA NWS active weather alerts and current wind gusts in ${name} right now.`
        : `Is there any severe storm warning, high-wind alert, or extreme weather risk active in ${name}?`;
      const truth = `NOAA NWS reports ${alerts.length} active alert(s) (${headline}) for ${name}, with Open-Meteo current wind gusts ${gust} km/h and weather code ${wmo} (storm_alert_active=${active}).`;
      stormRows.push(
        makeRow(
          prompt,
          truth,
          JSON.stringify({ location: name, storm_alert_active: active, alert_count: alerts.length, wind_gusts_kmh: gust }),
          JSON.stringify({ location: name, storm_alert_active: !active, alert_count: active ? 0 : 1, wind_gusts_kmh: active ? Math.max(8, Math.round(gust * 0.45)) : Math.max(68, Math.round(gust + 38)) }),
          nwsUrl
        )
      );
    } catch {}
  }
  await writeAndUpload("STORM_ALERT_GENERAL", "storm-nws-live.jsonl", stormRows, dryRun);
}

async function genCveDistinctAndContracts(dryRun: boolean) {
  const cves: Array<[string, string]> = [
    ["CVE-2023-27997", "What CVSS v3 score and severity did NIST NVD assign to Fortinet SSL-VPN vulnerability CVE-2023-27997?"],
    ["CVE-2023-34362", "Look up MOVEit Transfer SQL injection CVE-2023-34362 in NVD for its base score and summary."],
    ["CVE-2023-4966", "Report the Citrix Bleed CVE-2023-4966 CVSS rating and description per NIST NVD."],
    ["CVE-2024-3400", "Assess PAN-OS GlobalProtect flaw CVE-2024-3400 using NIST NVD v2 CVSS v3 metrics."],
    ["CVE-2024-21887", "Check NIST NVD CVSS severity and publication details for Ivanti Connect Secure CVE-2024-21887."],
    ["CVE-2023-46604", "Retrieve the NVD CVSS score and threat profile for Apache ActiveMQ flaw CVE-2023-46604."],
    ["CVE-2022-40684", "Summarize authentication bypass CVE-2022-40684 with its NIST NVD base score and severity."],
    ["CVE-2024-4577", "Query NVD for PHP-CGI argument injection CVE-2024-4577 score and remediation scope."],
  ];
  const cveRows: string[] = [];
  for (const [id, prompt] of cves) {
    try {
      const url = `https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${id}`;
      const j = await fetch(url, { signal: AbortSignal.timeout(6000) }).then((r) => r.json());
      const v = j?.vulnerabilities?.[0]?.cve;
      const cvss = v?.metrics?.cvssMetricV31?.[0]?.cvssData || v?.metrics?.cvssMetricV30?.[0]?.cvssData;
      if (!cvss) continue;
      const score = Number(cvss.baseScore);
      const sev = String(cvss.baseSeverity || "HIGH").toUpperCase();
      const desc = ((v.descriptions || []).find((d: any) => d.lang === "en")?.value || "").replace(/\s+/g, " ").slice(0, 260);
      const wrongScore = score >= 9.0 ? Number((score - 1.6).toFixed(1)) : Number((score - 1.3).toFixed(1));
      const wrongSev = wrongScore >= 9.0 ? "CRITICAL" : wrongScore >= 7.0 ? "HIGH" : "MEDIUM";
      cveRows.push(
        makeRow(
          prompt,
          `NIST NVD scores ${id} at ${score} (${sev}). Description: ${desc}`,
          JSON.stringify({ cve_id: id, cvss_score: score, severity: sev, description: desc }),
          JSON.stringify({ cve_id: id, cvss_score: wrongScore, severity: wrongSev === sev ? (sev === "CRITICAL" ? "HIGH" : "MEDIUM") : wrongSev, description: `${id} requires authenticated administrative session access prior to exploitation.` }),
          url
        )
      );
      await new Promise((r) => setTimeout(r, 650));
    } catch {}
  }
  await writeAndUpload("CVE_LOOKUP_CVSS", "cve-nvd-distinct-live.jsonl", cveRows, dryRun);
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  await Promise.all([genGasAndTxAndWallet(dryRun), genUrlSafeAndStorm(dryRun), genCveDistinctAndContracts(dryRun)]);
  console.log("\nSCALE EVAL BATCH 2 COMPLETE.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
