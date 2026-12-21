import fs from "node:fs";
import path from "node:path";

async function main() {
  const intentsRes = await fetch("https://devnode.telegraphprotocol.com/engine/v1/intents").then((r) => r.json());
  const canonicalSet = new Set((intentsRes.intents || []).map((x: any) => x.intent_id));

  const yamlDir = path.resolve("public/miners");
  const files = fs.readdirSync(yamlDir).filter((f) => f.endsWith(".yaml")).sort();

  let okCount = 0;
  for (const file of files) {
    const txt = fs.readFileSync(path.join(yamlDir, file), "utf8");
    const slug = txt.match(/^slug:\s*([^\r\n#]+)/m)?.[1]?.trim();
    const baseUrl = txt.match(/^base_url:\s*([^\r\n#]+)/m)?.[1]?.trim();
    const extPaths = [...txt.matchAll(/external_path:\s*([^\r\n#]+)/g)].map((m) => m[1].trim());
    const supMatch = txt.match(/supported_intents:\s*\r?\n((?:\s*-\s*[^\r\n]+\r?\n?)+)/);
    const intents = supMatch
      ? [...supMatch[1].matchAll(/^\s*-\s*([A-Z0-9_]+)/gm)].map((m) => m[1])
      : [];

    const missingIntents = intents.filter((i) => !canonicalSet.has(i));
    const missingRoutes = extPaths.filter((p) => {
      const clean = p.replace(/^\/api\//, "");
      return !fs.existsSync(path.resolve("app/api", clean, "route.ts"));
    });

    if (!slug || !baseUrl || intents.length === 0 || missingIntents.length || missingRoutes.length) {
      console.error(`FAIL ${file}:`, { slug, baseUrl, intents, missingIntents, missingRoutes });
      process.exitCode = 1;
    } else {
      okCount++;
      console.log(`OK ${file} (${slug}) -> ${intents.join(", ")} -> ${extPaths.join(", ")}`);
    }
  }
  console.log(`\nValidated ${okCount}/${files.length} Miner YAMLs.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
