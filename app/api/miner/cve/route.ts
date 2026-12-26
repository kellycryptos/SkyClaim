import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function computeCvssV3FromVector(vec: string): { score: number; severity: string } | null {
  if (!vec || !/^CVSS:3\.[01]\//i.test(vec)) return null;
  const parts: Record<string, string> = {};
  for (const token of vec.split("/").slice(1)) {
    const [k, v] = token.split(":");
    if (k && v) parts[k] = v;
  }
  const av: Record<string, number> = { N: 0.85, A: 0.62, L: 0.55, P: 0.2 };
  const ac: Record<string, number> = { L: 0.77, H: 0.44 };
  const ui: Record<string, number> = { N: 0.85, R: 0.62 };
  const cia: Record<string, number> = { H: 0.56, L: 0.22, N: 0 };
  const scopeChanged = parts.S === "C";
  const prMap: Record<string, number> = scopeChanged
    ? { N: 0.85, L: 0.68, H: 0.5 }
    : { N: 0.85, L: 0.62, H: 0.27 };

  const avV = av[parts.AV];
  const acV = ac[parts.AC];
  const prV = prMap[parts.PR];
  const uiV = ui[parts.UI];
  const cV = cia[parts.C];
  const iV = cia[parts.I];
  const aV = cia[parts.A];
  if ([avV, acV, prV, uiV, cV, iV, aV].some((x) => x === undefined)) return null;

  const iscBase = 1 - (1 - cV) * (1 - iV) * (1 - aV);
  const impact = scopeChanged
    ? 7.52 * (iscBase - 0.029) - 3.25 * Math.pow(iscBase - 0.02, 15)
    : 6.42 * iscBase;
  if (impact <= 0) return { score: 0, severity: "NONE" };
  const exploitability = 8.22 * avV * acV * prV * uiV;
  const raw = scopeChanged ? Math.min(1.08 * (impact + exploitability), 10) : Math.min(impact + exploitability, 10);
  const score = Math.ceil(Math.round(raw * 1e5) / 1e4) / 10;
  const severity = score >= 9.0 ? "CRITICAL" : score >= 7.0 ? "HIGH" : score >= 4.0 ? "MEDIUM" : score > 0 ? "LOW" : "NONE";
  return { score, severity };
}

const cveCache = new Map<string, { payload: any; expiresAt: number }>();
const MAX_CVE_CACHE = 500;

function setCveCache(cveId: string, payload: any) {
  if (cveCache.size >= MAX_CVE_CACHE) {
    const oldestKey = cveCache.keys().next().value;
    if (oldestKey) cveCache.delete(oldestKey);
  }
  cveCache.set(cveId, { payload, expiresAt: Date.now() + 15 * 60 * 1000 });
}

async function lookupCve(rawId: string) {
  const cveId = rawId.trim().toUpperCase();
  if (!/^CVE-\d{4}-\d{4,}$/.test(cveId)) {
    return NextResponse.json({ error: "Invalid cve_id; expected format CVE-YYYY-NNNN+" }, { status: 400 });
  }

  const cached = cveCache.get(cveId);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(cached.payload);
  }

  // 1. Primary: NIST NVD API v2
  try {
    const nvdUrl = `https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${encodeURIComponent(cveId)}`;
    const res = await fetch(nvdUrl, {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      const vuln = json?.vulnerabilities?.[0]?.cve;
      if (vuln) {
        const metrics = vuln.metrics || {};
        const pickMetric = (arr: any[] | undefined) => {
          if (!Array.isArray(arr) || arr.length === 0) return null;
          return (
            arr.find((x) => x?.source === "nvd@nist.gov" && x?.type === "Primary") ||
            arr.find((x) => x?.source === "nvd@nist.gov") ||
            arr.find((x) => x?.type === "Primary") ||
            arr[0]
          );
        };
        const m31 = pickMetric(metrics.cvssMetricV31);
        const m30 = pickMetric(metrics.cvssMetricV30);
        const m2 = pickMetric(metrics.cvssMetricV2);
        const v31 = m31?.cvssData;
        const v30 = m30?.cvssData;
        const v2 = m2?.cvssData;
        const cvss = v31 || v30 || v2;
        const score = cvss?.baseScore != null ? Number(cvss.baseScore) : null;
        const sev = String(
          v31?.baseSeverity || v30?.baseSeverity || m2?.baseSeverity || "UNKNOWN"
        ).toUpperCase();
        const descObj = (vuln.descriptions || []).find((d: any) => d.lang === "en") || vuln.descriptions?.[0];
        const refs = (vuln.references || []).slice(0, 6).map((r: any) => r.url).filter(Boolean);
        const published = vuln.published ? String(vuln.published).slice(0, 10) : null;

        if (score !== null) {
          const payload = {
            cve_id: vuln.id || cveId,
            cvss_score: score,
            cvss_base_score: score,
            severity: sev,
            description: descObj?.value || "No description provided.",
            published,
            references: refs,
            source: nvdUrl,
          };
          setCveCache(cveId, payload);
          return NextResponse.json(payload);
        }
      }
    }
  } catch {}

  // 2. Fallback: GitHub Advisory Database (handles NVD 429 bursts with exact CVSS scores)
  try {
    const ghUrl = `https://api.github.com/advisories?cve_id=${encodeURIComponent(cveId)}`;
    const res = await fetch(ghUrl, {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0", Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    });
    if (res.ok) {
      const arr = await res.json().catch(() => []);
      const adv = Array.isArray(arr) ? arr[0] : null;
      const vecScore = computeCvssV3FromVector(adv?.cvss?.vector_string || "");
      const numScore = typeof adv?.cvss?.score === "number" ? adv.cvss.score : vecScore?.score ?? null;
      if (adv && numScore !== null) {
        const payload = {
          cve_id: adv.cve_id || cveId,
          cvss_score: numScore,
          cvss_base_score: numScore,
          cvss_vector: adv?.cvss?.vector_string || null,
          severity: String(adv.severity || vecScore?.severity || "UNKNOWN").toUpperCase(),
          description: adv.summary || adv.description || "Vulnerability record from GitHub Advisory Database.",
          published: adv.published_at ? String(adv.published_at).slice(0, 10) : null,
          references: Array.isArray(adv.references) ? adv.references.slice(0, 6) : [],
          source: ghUrl,
        };
        setCveCache(cveId, payload);
        return NextResponse.json(payload);
      }
    }
  } catch {}

  // 2. Fallback: OSV.dev
  try {
    const osvUrl = `https://api.osv.dev/v1/vulns/${encodeURIComponent(cveId)}`;
    const res = await fetch(osvUrl, {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    });
    if (res.ok) {
      const v = await res.json();
      const vecStr = typeof v?.severity?.[0]?.score === "string" ? v.severity[0].score : "";
      const vecParsed = computeCvssV3FromVector(vecStr);
      const scoreRaw = v?.database_specific?.cvss?.score ?? v?.severity?.[0]?.score;
      const numScore = typeof scoreRaw === "number" ? scoreRaw : vecParsed?.score ?? null;
      const sev =
        String(v?.database_specific?.severity || vecParsed?.severity || "UNKNOWN").toUpperCase();
      return NextResponse.json({
        cve_id: v.id || cveId,
        cvss_score: numScore,
        cvss_base_score: numScore,
        cvss_vector: vecStr || null,
        severity: sev,
        description: v.details || v.summary || "Vulnerability record from OSV.",
        published: v.published ? String(v.published).slice(0, 10) : null,
        references: (v.references || []).slice(0, 6).map((r: any) => r.url).filter(Boolean),
        source: osvUrl,
      });
    }
  } catch {}

  return NextResponse.json({ error: `CVE record ${cveId} not found in NVD or OSV.` }, { status: 404 });
}

export async function GET(req: NextRequest) {
  const cveId = req.nextUrl.searchParams.get("cve_id") || "";
  if (!cveId.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: cve_id" }, { status: 400 });
  }
  return lookupCve(cveId);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const cveId = String(body?.cve_id || "");
  if (!cveId.trim()) {
    return NextResponse.json({ error: "Missing required field: cve_id" }, { status: 400 });
  }
  return lookupCve(cveId);
}
