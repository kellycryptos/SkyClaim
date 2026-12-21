const urls = [
  "https://coins.llama.fi/prices/current/coingecko:ethereum,coingecko:bitcoin,coingecko:solana",
  "https://yields.llama.fi/pools",
  "https://dns.google/resolve?name=github.com&type=A",
  "https://cloudflare-dns.com/dns-query?name=github.com&type=A",
  "https://ipwho.is/8.8.8.8",
  "https://rdap.org/domain/github.com",
  "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=51.5074&longitude=-0.1278&current=us_aqi,european_aqi,pm2_5,pm10",
  "https://api.worldbank.org/v2/country/USA/indicator/FP.CPI.TOTL.ZG?format=json&per_page=3",
  "https://openphish.com/feed.txt",
  "https://urlhaus.abuse.ch/downloads/text_online/",
  "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard",
];

const results = await Promise.all(
  urls.map(async (u) => {
    const t = Date.now();
    try {
      const r = await fetch(u, {
        headers: { Accept: "application/dns-json, application/json, text/plain" },
        signal: AbortSignal.timeout(8000),
      });
      const buf = await r.text();
      return { host: u.split("/")[2], path: "/" + u.split("/").slice(3).join("/").slice(0, 35), status: r.status, ms: Date.now() - t, bytes: buf.length, sample: buf.slice(0, 120) };
    } catch (e) {
      return { host: u.split("/")[2], err: e.message };
    }
  })
);
console.log(JSON.stringify(results, null, 2));
