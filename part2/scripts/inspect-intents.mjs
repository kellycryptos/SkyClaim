const res = await fetch("https://devnode.telegraphprotocol.com/engine/v1/intents");
const data = await res.json();
const sorted = [...(data.intents || [])].sort((a, b) => (a.miner_count || 0) - (b.miner_count || 0));
console.log(`Total canonical intents: ${sorted.length}\n`);
for (const x of sorted.slice(0, 65)) {
  console.log(`${String(x.miner_count ?? 0).padStart(2)} | ${(x.class || "").padEnd(13)} | ${x.intent_id} | ${(x.description || "").replace(/\s+/g, " ").slice(0, 140)}`);
}
