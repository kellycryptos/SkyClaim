import { ethers } from "ethers";

async function verifyAll() {
  console.log("=== 1. CHECKING GLEIF LEI RECORDS ===");
  for (const lei of ['549300VLM128XJ391Z82', '9845001C4070E5N07806']) {
    try {
      const res = await fetch('https://api.gleif.org/api/v1/lei-records/' + lei, {
        headers: { Accept: "application/vnd.api+json" },
        signal: AbortSignal.timeout(10000)
      });
      console.log(`LEI ${lei} HTTP status: ${res.status}`);
      if (res.ok) {
        const d = await res.json();
        console.log(`  Legal Name: ${d.data?.attributes?.entity?.legalName?.name}`);
        console.log(`  Registration Status: ${d.data?.attributes?.registration?.status}`);
        console.log(`  Country: ${d.data?.attributes?.entity?.legalAddress?.country}`);
      }
    } catch (e: any) {
      console.error(`  Error querying ${lei}:`, e.message);
    }
  }

  console.log("\n=== 2. CHECKING BASE SEPOLIA TRANSACTIONS ===");
  const provider = new ethers.JsonRpcProvider("https://sepolia.base.org");
  const baseHashes = [
    { name: "0x84ab1cc5...", hash: "0x84ab1cc501a8b125202e524ca4cae7dff02b7a112b95a9caf7ff3dda517b8145" },
    { name: "0xae55641f...", hash: "0xae55641f71da3bdb358cf9609462436609e0df067e7ed381cf3ea9cc4a1f9494" },
    { name: "0x1af69d65...", hash: "0x1af69d658b1475570501718972e5787f6d9d930b1600705c1aaee8368ccb2e18" },
    { name: "0xe7667435...", hash: "0xe7667435800dd7b8ff7aed2f3246a131e1fe98c95cf22f00bc455c1ebb830002" },
    { name: "0xe08fd142... (Probe)", hash: "0xe08fd142ee4e3ad4a353e074615682c3b5c19c71b5d34a301ba81c9e6064d9db" }
  ];

  for (const item of baseHashes) {
    try {
      const tx = await provider.getTransaction(item.hash);
      const receipt = await provider.getTransactionReceipt(item.hash);
      if (tx && receipt) {
        console.log(`✓ ${item.name}: Block ${receipt.blockNumber}, Status: ${receipt.status === 1 ? 'SUCCESS' : 'FAILED'}, To: ${tx.to}`);
        for (const log of receipt.logs) {
          if (log.topics[0] === '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef') {
            const from = ethers.getAddress('0x' + log.topics[1].slice(26));
            const to = ethers.getAddress('0x' + log.topics[2].slice(26));
            const amount = Number(BigInt(log.data)) / 1e6;
            console.log(`    USDC Transfer: ${amount} USDC from ${from} to ${to}`);
          }
        }
      } else {
        console.log(`✕ ${item.name}: NOT FOUND on Base Sepolia`);
      }
    } catch (e: any) {
      console.log(`⚠ ${item.name}: Error ${e.message}`);
    }
  }

  console.log("\n=== 3. CHECKING SOLANA DEVNET SIGNATURES ===");
  const solSignatures = [
    { name: "5P4mbeGF...", sig: "5P4mbeGFaggKaFNoz1mbH9XWM9RJ8Yz7exKYg9oTrhi1hKp6VuLdXF3Dk2Eep1UAccyq6UMMx8DX6E84pCWRKyR5" },
    { name: "wepS4cfT...", sig: "wepS4cfTJaKvpJbC56iHzYjTrHSw53V3u4r2V2TVogYWB4HQ65NZx97Y9Vy1dN834kd937ERMwCRnoY8MTr5BhU" },
    { name: "4oeFu13H...", sig: "4oeFu13Hm7EuKrLFCgLQq4VmFRy1mWhu6xeYV5fMPcXBNpmWEtkLdyNTBwWSiFZZWA5o2ohWeJkwR91M5nBbq3xf" }
  ];

  for (const item of solSignatures) {
    try {
      const res = await fetch("https://api.devnet.solana.com", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "getTransaction",
          params: [item.sig, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]
        }),
        signal: AbortSignal.timeout(10000)
      });
      const data = await res.json();
      if (data.result) {
        console.log(`✓ ${item.name}: Slot ${data.result.slot}, Error: ${data.result.meta?.err || 'None (Success)'}, Fee: ${data.result.meta?.fee} lamports`);
      } else {
        console.log(`✕ ${item.name}: ${JSON.stringify(data.error || 'Not found or slot purged')}`);
      }
    } catch (e: any) {
      console.log(`⚠ ${item.name}: Error ${e.message}`);
    }
  }
}

verifyAll();
