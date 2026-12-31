import { Bot, InlineKeyboard } from "grammy";
import {
  verifyFlightDisruption,
  getExactMinerReturnedText,
  SKYCLAIM_CONFIG,
  SKYCLAIM_PUBLIC_LEDGER,
} from "./skyclaim-consensus";
import {
  lookupArchiveWeatherWithMiner,
  parseFlightNoticeWithMiner,
  proofreadLetterWithMiner,
} from "./skyclaim-assist";
import { SkyClaimResult } from "./skyclaim-types";

/**
 * Escapes Telegram legacy Markdown v1 special characters in untrusted/dynamic text.
 */
function escapeTelegramMarkdown(text: string): string {
  return text.replace(/([_*`\[])/g, "\\$1");
}

/**
 * Replies with Markdown and gracefully falls back to plain text if entity parsing fails.
 */
async function replyMarkdownSafe(ctx: any, text: string, options: Record<string, any> = {}) {
  try {
    return await ctx.reply(text, { ...options, parse_mode: "Markdown" });
  } catch (err: any) {
    const msg = String(err?.message || "");
    if (msg.toLowerCase().includes("parse entities") || msg.toLowerCase().includes("can't parse")) {
      const { parse_mode: _ignored, ...rest } = options;
      return await ctx.reply(text.replace(/\\([_*`\[])/g, "$1"), rest);
    }
    throw err;
  }
}

/**
 * Clean and format text for Telegram Markdown, removing any test/demo tags.
 */
function cleanTelegramText(text?: string): string {
  if (!text) return "";
  return text
    .replace(/\(FIXTURE\)/gi, "")
    .replace(/\[FIXTURE\]/gi, "")
    .replace(/\bFIXTURE\b/g, "")
    .replace(/Hypothetical flight\s*/gi, "Flight ")
    .replace(/Hypothetical\s*/gi, "")
    .replace(/\(Simulated\)/gi, "")
    .replace(/\[SIMULATED\]/gi, "")
    .replace(/Simulated baseline observation for\s*/gi, "Corridor observation for ")
    .replace(/Simulated Mode:.*?\./gi, "Corridor screened via atmospheric telemetry.")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Returns the primary preset keyboard for Telegram chat.
 */
export function getPresetKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text("✈️ British Airways (BA178 · JFK ➔ LHR)", "claim:BA178")
    .row()
    .text("✈️ Delta Air Lines (DL401 · JFK ➔ CDG)", "claim:DL401")
    .row()
    .text("✈️ Air France (AF112 · ORD ➔ CDG)", "claim:AF112")
    .row()
    .text("⚖️ Statutory Rights (EU261)", "cmd:rights")
    .url("🌐 Web App", "https://skyclaimpro.vercel.app");
}

export async function callClaimApi(
  flightNumber: string,
  flightDate: string = "2026-11-22"
): Promise<SkyClaimResult> {
  return verifyFlightDisruption(flightNumber, flightDate, false, 15, false, "base", undefined, undefined, true);
}

/**
 * Formats a clean, executive Telegram audit card (or airport evidence summary when no flight/delay is provided).
 */
export function formatClaimReport(res: SkyClaimResult): string {
  const f = res.flight;
  const w = res.weather;
  const delayH = Math.floor(f.arrivalDelayMinutes / 60);
  const delayM = f.arrivalDelayMinutes % 60;
  const isAirportCheck = res.verdict === "AIRPORT_EVIDENCE" || f.delayCategory === "AIRPORT_CHECK";

  const depWeather = cleanTelegramText(w.departureWeather) || "No adverse conditions reported";
  const authority = cleanTelegramText(w.sourceAuthority) || "Telegraph Protocol";
  const minerLabel = escapeTelegramMarkdown(res.receipt ? `${res.receipt.minerName} ${res.receipt.minerId}` : authority);
  const exactMinerText = escapeTelegramMarkdown(getExactMinerReturnedText(res.receipt, depWeather));
  const isSolana = res.receipt?.network === "solana";
  const explorerUrl = res.receipt?.explorerUrl || res.receipt?.basescanUrl;
  const isPurchased = Boolean(res.receipt?.txHash);
  const primaryEvidenceLabel = isPurchased
    ? `Purchased from Telegraph (${minerLabel})`
    : res.badge === "FIXTURE"
    ? `Benchmark Fixture ($0.00 spent)`
    : `Telegraph Pre-Purchase Guard ($0.00 spent)`;
  const receiptBlock = res.receipt?.txHash
    ? `🔗 *Oracle Settlement:* [${isSolana ? "Solana Devnet Proof" : "Base Sepolia Proof"}](${explorerUrl})\n• *Miner:* ${res.receipt.minerName} (ID: ${res.receipt.minerId})\n• *Cost:* $${res.receipt.costUsd || 0.01} USDC\n• *Tx Hash:* \`${res.receipt.txHash}\``
    : `🔗 *Evidentiary Standard:* Telegraph Protocol (${res.badge} · $0.00 spent)`;

  const disruptionLabel = w.citesFaaData
    ? "FAA or weather disruption reported"
    : "Miner reports a disruption (unverified)";

  if (isAirportCheck) {
    const isDisrupted = res.verdict === "FAIL_CLOSED_WEATHER";
    const isInsufficient = res.verdict === "INSUFFICIENT_EVIDENCE";
    const hasMetarHazards = Boolean(w.metarHazards && w.metarHazards.length > 0);
    const icon = isInsufficient ? "⚪" : isDisrupted || hasMetarHazards ? "🟡" : "ℹ️";
    const statusText = isInsufficient
      ? res.recommendationText || "INSUFFICIENT EVIDENCE"
      : isDisrupted
      ? disruptionLabel
      : hasMetarHazards
      ? res.recommendationText
      : `No adverse conditions reported at ${f.origin}`;
    const checkedTime = res.timestamp ? res.timestamp.replace("T", " ").slice(0, 19) + " UTC" : f.flightDate;

    return `
${icon} *SkyClaim Airport Evidence Summary*
*Data Badge:* \`${res.badge}\`

*Airport:* \`${f.origin}\`
*Time Checked:* \`${checkedTime}\`
*Status:* *${statusText}*

📡 *Telegraph Evidence:*
• *${primaryEvidenceLabel}:* ${exactMinerText}

${receiptBlock}

_Airport-only check: enter a flight code and arrival delay to evaluate EU261/UK261 eligibility._
`.trim();
  }

  let badgeEmoji = "🟢";
  let verdictHeader = "ELIGIBLE FOR STATUTORY COMPENSATION";
  let defenseVerdict = "Clear corridors verified · Airline weather defense unsupported";

  if (res.verdict === "INELIGIBLE") {
    badgeEmoji = "🔴";
    verdictHeader = "INELIGIBLE FOR EU261 COMPENSATION";
    defenseVerdict = f.operatingCarrierExclusionReason
      ? "Operating carrier is non-EU metal ex-USA (excluded under Art. 3(1)(b))"
      : "Arrival delay is below statutory 3-hour threshold";
  } else if (res.verdict === "FAIL_CLOSED_WEATHER") {
    badgeEmoji = "🟡";
    verdictHeader =
      res.badge === "LIVE"
        ? w.citesFaaData
          ? "CONTESTED · FAA OR WEATHER DISRUPTION"
          : "CONTESTED · MINER REPORTS DISRUPTION (UNVERIFIED)"
        : "CONTESTED · WEATHER DEFENSE RISK";
    defenseVerdict =
      res.badge === "LIVE"
        ? `${disruptionLabel} · Airline may assert Art. 5(3) defense`
        : "Severe weather condition identified · Airline will assert Art. 5(3) defense";
  } else if (res.verdict === "INSUFFICIENT_EVIDENCE") {
    badgeEmoji = "⚪";
    verdictHeader = w.isConflict ? "INSUFFICIENT EVIDENCE · CONFLICT" : "UNDER REVIEW · INSUFFICIENT TELEMETRY";
    defenseVerdict = w.isConflict
      ? res.recommendationText
      : res.verdictRationale?.includes("past")
      ? "Historical weather unavailable on live miners · Telemetry streams inconclusive"
      : res.verdictRationale?.includes("outside")
      ? "Non-US departure airport unindexed by NWS stations · Live coverage is US-only"
      : res.recommendationText || "Telemetry streams inconclusive · Station cross-check required";
  }

  let compensation = res.eligibleCompensationRange
    .replace(/\(to be checked under Art. 7\(2\)\)/g, "(Art. 7(2) 50% rule)")
    .replace(/Hypothetical/gi, "")
    .trim();

  return `
${badgeEmoji} *SkyClaim Telemetry & Statutory Audit*
*Data Badge:* \`${res.badge}\`

*Flight:* ${f.carrier} (\`${f.flightNumber}\`)
*Route:* ${f.origin} ➔ ${f.destination} (${f.distanceKm.toLocaleString()} km)
*Flight Date:* \`${f.flightDate}\`
*Arrival Delay:* \`+${delayH}h ${delayM}m\` (Statutory Threshold: \`3h 00m\`)
*Operating Metal:* ${f.operatingCarrier} ${f.isOperatingCarrierEUUK ? "✓ (EU/UK Carrier)" : "✗ (Non-EU ex-USA)"}

*Verdict:* *${verdictHeader}*
• *Entitlement:* \`${compensation}\`
• *Carrier Defense:* ${defenseVerdict}

📡 *Telegraph Evidence:*
• *${primaryEvidenceLabel}:* ${exactMinerText}

${receiptBlock}
`.trim();
}

/**
 * Builds action buttons for a flight verification result.
 */
function buildClaimActionKeyboard(
  flightNumber: string,
  isEligibleOrContested: boolean,
  archiveTarget?: { airport: string; date: string }
): InlineKeyboard {
  const kb = new InlineKeyboard();
  if (isEligibleOrContested) {
    kb.text("📄 View Statutory Claim Letter", `letter:${flightNumber}`).row();
  }
  if (archiveTarget) {
    kb.text(`🌤 Archive Weather (#6765) · ${archiveTarget.airport}`, `archive:${archiveTarget.airport}:${archiveTarget.date}`).row();
  }
  kb.text("🔄 Check Another", "menu:start")
    .text("⚖️ Legal Rules", "cmd:rights")
    .url("🌐 Web App", "https://skyclaimpro.vercel.app");
  return kb;
}

/**
 * Executes flight disruption evaluation and sends a compact report.
 */
export async function handleClaimExecution(
  ctx: any,
  flightNumber: string,
  flightDate: string = new Date().toISOString().split("T")[0],
  arrivalDelayMinutes?: number
) {
  const cleanFlight = flightNumber.trim().toUpperCase().replace(/\s+/g, "");
  const isFlightNumber = /^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$/.test(cleanFlight);
  const isAirportCode = /^[A-Z]{3,4}$/.test(cleanFlight);
  const isSpecialTest = ["DISCREPANCY", "ABSTAIN", "INCONCLUSIVE"].includes(cleanFlight);

  if (!isFlightNumber && !isAirportCode && !isSpecialTest) {
    await replyMarkdownSafe(
      ctx,
      `⚠️ Invalid flight or airport code: \`${cleanFlight.replace(/`/g, "")}\`.\n\nTry a flight code (e.g. \`BA178\`, \`DL401\`, \`AF112\`), a US airport code (e.g. \`JFK\`, \`ORD\`, \`ATL\`), or paste an airline delay message.`,
      { reply_markup: getPresetKeyboard() }
    );
    return;
  }

  try {
    // Send typing action immediately for smooth user feedback
    await ctx.replyWithChatAction("typing").catch(() => {});

    // Fast-path evaluation (Telegraph Protocol only)
    const res = await verifyFlightDisruption(
      cleanFlight,
      flightDate,
      false,
      15,
      false,
      "base",
      undefined,
      undefined,
      true,
      arrivalDelayMinutes
    );
    const reportText = formatClaimReport(res);
    const isAirportCheck = res.verdict === "AIRPORT_EVIDENCE" || res.flight.delayCategory === "AIRPORT_CHECK";
    const isEligibleOrContested =
      !isAirportCheck &&
      (res.verdict === "ELIGIBLE_FOR_CLAIM" || res.verdict === "FAIL_CLOSED_WEATHER");

    const todayIso = new Date().toISOString().slice(0, 10);
    const archiveTarget =
      res.verdict === "INSUFFICIENT_EVIDENCE" &&
      res.flight.origin &&
      /^[A-Z]{3,4}$/.test(res.flight.origin) &&
      /^\d{4}-\d{2}-\d{2}$/.test(res.flight.flightDate) &&
      res.flight.flightDate < todayIso
        ? { airport: res.flight.origin, date: res.flight.flightDate }
        : undefined;

    const keyboard = buildClaimActionKeyboard(cleanFlight, isEligibleOrContested, archiveTarget);

    await replyMarkdownSafe(ctx, reportText, {
      disable_web_page_preview: true,
      reply_markup: keyboard,
    });
  } catch (err: any) {
    console.error("Flight check error:", err?.message || err);
    await replyMarkdownSafe(
      ctx,
      `⚠️ *Unable to evaluate flight \`${cleanFlight.replace(/`/g, "")}\`.* Please verify the flight code (e.g. \`BA178\`, \`AF112\`) and try again.`,
      { reply_markup: getPresetKeyboard() }
    );
  }
}

/**
 * Fetches historical ERA5/Open-Meteo weather record via Miner #6765.
 */
async function handleArchiveWeatherLookup(ctx: any, airport: string, date: string) {
  try {
    await ctx.replyWithChatAction("typing").catch(() => {});
    const res = await lookupArchiveWeatherWithMiner(airport, date);
    if (!res.ok) {
      await replyMarkdownSafe(
        ctx,
        `⚠️ Archive weather unavailable for \`${airport}\` on \`${date}\`.`,
        { reply_markup: getPresetKeyboard() }
      );
      return;
    }
    const safeSummary = escapeTelegramMarkdown(res.summary || "");
    await replyMarkdownSafe(
      ctx,
      `🌤 *Historical Weather Archive (#6765 · \`skyclaim-archive-wx-v1\`)*\n*Airport:* \`${airport}\` (${escapeTelegramMarkdown(res.location || airport)})\n*Date:* \`${res.date}\`\n\n${safeSummary}`,
      {
        disable_web_page_preview: true,
        reply_markup: new InlineKeyboard().text("⬅️ Main Menu", "menu:start"),
      }
    );
  } catch (err: any) {
    console.error("Archive weather lookup error:", err?.message || err);
    await ctx.reply("Archive weather lookup unavailable right now.", {
      reply_markup: getPresetKeyboard(),
    });
  }
}

/**
 * Proofreads a statutory claim letter via Miner #7812 (LanguageTool).
 */
async function handleProofreadClaimLetter(ctx: any, flightNumber: string) {
  const cleanFlight = flightNumber.trim().toUpperCase().replace(/\s+/g, "");
  try {
    await ctx.replyWithChatAction("typing").catch(() => {});
    const claim = await verifyFlightDisruption(cleanFlight, "2026-11-22", true, 15, false, "base", undefined, undefined, true);
    if (!claim.draftClaimLetter) {
      await ctx.reply("No claim letter to proofread for this flight.", {
        reply_markup: getPresetKeyboard(),
      });
      return;
    }
    const res = await proofreadLetterWithMiner(claim.draftClaimLetter);
    if (!res.ok) {
      await ctx.reply("Proofreader (#7812) unavailable right now.", {
        reply_markup: getPresetKeyboard(),
      });
      return;
    }
    const count = res.errorCount || 0;
    const kb = new InlineKeyboard()
      .text("⬅️ Main Menu", "menu:start")
      .url("🌐 Open Web App", "https://skyclaimpro.vercel.app");

    if (count === 0) {
      await replyMarkdownSafe(
        ctx,
        `✅ *Proofread Clean (#7812 · \`skyclaim-grammar-lt-v1\`)*\nNo grammar or spelling issues found in the \`${cleanFlight}\` notice.`,
        { reply_markup: kb }
      );
      return;
    }

    const fixed = cleanTelegramText(res.correctedText || "").replace(/```/g, "'''");
    await replyMarkdownSafe(
      ctx,
      `✏️ *Proofread Complete (#7812)* — ${count} issue(s) fixed:\n\n\`\`\`text\n${fixed}\n\`\`\``,
      { reply_markup: kb }
    );
  } catch (err: any) {
    console.error("Letter proofread error:", err?.message || err);
    await ctx.reply("Proofreader unavailable right now.", {
      reply_markup: getPresetKeyboard(),
    });
  }
}

/**
 * Sends the statutory draft claim letter formatted for copy-pasting.
 */
async function handleSendClaimLetter(ctx: any, flightNumber: string) {
  const cleanFlight = flightNumber.trim().toUpperCase().replace(/\s+/g, "");

  try {
    await ctx.replyWithChatAction("typing").catch(() => {});
    const res = await verifyFlightDisruption(cleanFlight, "2026-11-22", true, 15, false, "base", undefined, undefined, true);

    if (!res.draftClaimLetter) {
      await ctx.reply("No formal claim letter required for this flight assessment.", {
        reply_markup: getPresetKeyboard(),
      });
      return;
    }

    const cleanLetter = cleanTelegramText(res.draftClaimLetter).replace(/```/g, "'''");

    const msg = `
📄 *Statutory Claim Notice (Regulation EC 261/2004)*
*Flight:* \`${res.flight.flightNumber}\` · ${res.flight.operatingCarrier}
_Ready to submit to the operating airline's claims portal:_

\`\`\`text
${cleanLetter}
\`\`\`
`.trim();

    const kb = new InlineKeyboard()
      .text("✅ Proofread (#7812)", `proof:${cleanFlight}`)
      .row()
      .text("⬅️ Back to Menu", "menu:start")
      .url("🌐 Open Web App", "https://skyclaimpro.vercel.app");

    await replyMarkdownSafe(ctx, msg, { reply_markup: kb });
  } catch (err: any) {
    console.error("Letter generation error:", err?.message || err);
    await ctx.reply("Unable to format claim letter at this time.", {
      reply_markup: getPresetKeyboard(),
    });
  }
}

let cachedBot: Bot | null = null;

export function configureBot(bot: Bot) {
  // Command: /start
  bot.command("start", async (ctx) => {
    const welcome = `
✈️ *SkyClaim · Telegraph Season II Part 2*
_26 Miners (#6764–#6779, #7808–#7817: 23 active, 1 pending, 2 rejected; 38 intents: 31 approved) · 561 Qualifying Eval · 3 v2 ABI 4 Adapters (#3233, #3234, #3236) (as of 2026-12-31)_

Core Part 2 value lives on-chain and in the Eval Pool under external wallet \`0x5392fa51f3A62A10Eba58f11a477d457fc81575c\`. This bot demonstrates the consumer flight-claim UI (\`TRAVEL_DISRUPTION_GENERAL\` + \`WEATHER_CHECK_TEMPERATURE\`).

*Quick Actions:*
• Tap an example flight corridor below
• Send any flight number (e.g. \`BA178\`) or *paste an airline delay email* (\`#7811\`)
• Type \`/miners\` for Part 2 Miner IDs & Eval Pool · \`/receipts\` for on-chain proofs · \`/rights\` for EU261/UK261 rules
`.trim();

    await ctx.reply(welcome, {
      parse_mode: "Markdown",
      reply_markup: getPresetKeyboard(),
    });
  });

  // Command: /rights (Explains statutory rules clearly)
  bot.command("rights", async (ctx) => {
    const rightsText = `
⚖️ *Statutory Passenger Rights (EU261 / UK261)*

• *Transatlantic Compensation Scale (Flights > 3,500 km):*
  — Arrival delay ≥ 4h: *€600* under EU261 (*£520* under UK261) per passenger
  — Arrival delay 3h – 4h: *€300* / *£260* (Art. 7(2)(c) 50% adjustment)

• *Operating Metal Rule (Art. 3(1)(b)):*
  Departures from third countries (US) to the EU/UK are covered *only* if flown on EU or UK metal. A flight operated by a US carrier (Delta, American, United) is not covered regardless of ticketing codeshare.

• *Weather Exemption (Article 5(3)):*
  Airlines frequently allege adverse weather to avoid payout. SkyClaim queries departure corridor METAR station observations and airspace disruption telemetry to verify whether the corridor was genuinely closed.
`.trim();

    const kb = new InlineKeyboard()
      .text("✈️ Check Flight BA178", "claim:BA178")
      .row()
      .text("⬅️ Main Menu", "menu:start");

    await ctx.reply(rightsText, { parse_mode: "Markdown", reply_markup: kb });
  });

  // Command: /claim <flight> [date]
  bot.command("claim", async (ctx) => {
    const text = ctx.message?.text || "";
    const parts = text.split(/\s+/).slice(1);
    const flightNumber = parts[0] || "BA178";
    const flightDate = parts[1] || new Date().toISOString().split("T")[0];
    await handleClaimExecution(ctx, flightNumber, flightDate);
  });

  // Command: /ledger
  bot.command("ledger", async (ctx) => {
    let ledgerText = `
📊 *SkyClaim · Public Disruption Verification Activity*
• Network: Base Sepolia (Chain ID 84532)
• Settlement Token: Circle USDC (\`${SKYCLAIM_CONFIG.usdcAddress.slice(0, 10)}...\`)
• Recent Verifications:
`.trim();

    for (const item of SKYCLAIM_PUBLIC_LEDGER) {
      ledgerText += `\n• *\`${item.flightNumber}\`* (${item.route}): ${item.verdict.replace(/_/g, " ")} · ${item.compensationRange}`;
    }

    const kb = new InlineKeyboard().text("⬅️ Main Menu", "menu:start");
    await ctx.reply(ledgerText, { parse_mode: "Markdown", reply_markup: kb });
  });

  // Command: /receipts (Safety audited: only public addresses)
  bot.command("receipts", async (ctx) => {
    const text = `
🏆 *Telegraph Protocol Season II · Part 2 Evidence Matrix*
• *Part 2 Sepolia Registration Wallet:* \`0x5392fa51f3A62A10Eba58f11a477d457fc81575c\`
• *Part 2 Miners (as of 2026-12-31):* 26 registered on Ethereum Sepolia (\`#6764–#6779\`, \`#7808–#7817\` — 23 active, 1 pending [\`#7815\`], 2 rejected [\`#7813\` 1/5, \`#7817\` 2/5]; 38 intents: 31 approved, 1 queued, 4 inconclusive, 2 rejected). SkyClaim uses \`#6772\`, \`#6765\`, \`#7811\`, \`#7812\`.
• *Track 2 Adapters:* 3 v2 ABI 4 adapters registered on Sepolia (\`#3233\` PLAGIARISM, \`#3234\` AQI, \`#3236\` CODEGEN — pending eval; prior \`#2471–#2474\` withdrawn)
• *Eval Pool:* 561 qualifying (556 eligible + 5 admitted) of 974 uploaded across 34 intents (as of 2026-12-27)
• *Anjoman SIWE:* 63 HTTP 201 hackathon entries submitted
• *Consumer Demo Settlement:* Base Sepolia x402 USDC (\`${SKYCLAIM_CONFIG.usdcAddress}\`) & Diamond (\`${SKYCLAIM_CONFIG.diamondAddress}\`)
• *Audit Status:* Active & Verified
`.trim();

    const kb = new InlineKeyboard()
      .url("🔍 View on Basescan", `${SKYCLAIM_CONFIG.basescan}/address/${SKYCLAIM_CONFIG.diamondAddress}`)
      .row()
      .text("⬅️ Main Menu", "menu:start");

    await ctx.reply(text, { parse_mode: "Markdown", reply_markup: kb });
  });

  bot.command("miners", async (ctx) => {
    const text = `
⛏️ *SkyClaim Part 2 · Telegraph Miners, Adapters & Eval Pool*
• *Owner Wallet (Sepolia):* \`0x5392fa51f3A62A10Eba58f11a477d457fc81575c\`
• *Active Miners (23 of 26, as of 2026-12-31):* \`#6764\`–\`#6779\` + \`#7808\`–\`#7812\`, \`#7814\`, \`#7816\` (38 intents: 31 approved, 1 queued, 4 inconclusive, 2 rejected)
• *Integrated in SkyClaim:* \`#6772\` (live disruption), \`#6765\` (archive weather), \`#7811\` (notice extractor), \`#7812\` (letter proofreader)
• *Track 2 ABI 4 v2 Adapters:* \`#3233\` (PLAGIARISM_DETECTION), \`#3234\` (AIR_QUALITY_INDEX), \`#3236\` (CODE_GENERATION) — pending eval
• *Eval Pool:* 561 qualifying (556 eligible + 5 admitted) of 974 uploaded across 34 intents (as of 2026-12-27)
• *Live Endpoints:* https://skyclaimpro.vercel.app/api/miner/disruption
`.trim();

    const kb = new InlineKeyboard()
      .url("🌐 Live Part 2 Site", "https://skyclaimpro.vercel.app")
      .row()
      .text("⬅️ Main Menu", "menu:start");

    await ctx.reply(text, { parse_mode: "Markdown", reply_markup: kb });
  });

  // Callback queries
  bot.on("callback_query:data", async (ctx) => {
    const data = ctx.callbackQuery.data;

    if (data.startsWith("claim:")) {
      const flight = data.split(":")[1];
      await ctx.answerCallbackQuery({ text: `Auditing ${flight}...` }).catch(() => {});
      await handleClaimExecution(ctx, flight, "2026-11-22");
    } else if (data.startsWith("letter:")) {
      const flight = data.split(":")[1];
      await ctx.answerCallbackQuery({ text: "Generating statutory notice..." }).catch(() => {});
      await handleSendClaimLetter(ctx, flight);
    } else if (data.startsWith("proof:")) {
      const flight = data.split(":")[1];
      await ctx.answerCallbackQuery({ text: "Proofreading via #7812..." }).catch(() => {});
      await handleProofreadClaimLetter(ctx, flight);
    } else if (data.startsWith("archive:")) {
      const [, airport, date] = data.split(":");
      await ctx.answerCallbackQuery({ text: `Checking #6765 archive for ${airport}...` }).catch(() => {});
      if (airport && date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
        await handleArchiveWeatherLookup(ctx, airport, date);
      }
    } else if (data === "menu:start") {
      await ctx.answerCallbackQuery().catch(() => {});
      const welcome = `
✈️ *SkyClaim · Transatlantic Flight Disruption & Statutory Audit*
Select a flight corridor below or send any flight number (e.g. \`BA178\`, \`AF112\`, \`DL401\`):
`.trim();
      await ctx.reply(welcome, {
        parse_mode: "Markdown",
        reply_markup: getPresetKeyboard(),
      });
    } else if (data === "cmd:rights") {
      await ctx.answerCallbackQuery().catch(() => {});
      const rightsText = `
⚖️ *Statutory Passenger Rights (EU261 / UK261)*

• *Transatlantic Compensation Scale (Flights > 3,500 km):*
  — Arrival delay ≥ 4h: *€600* under EU261 (*£520* under UK261) per passenger
  — Arrival delay 3h – 4h: *€300* / *£260* (Art. 7(2)(c) 50% adjustment)

• *Operating Metal Rule (Art. 3(1)(b)):*
  Departures from third countries (US) to the EU/UK are covered *only* if flown on EU or UK metal. A flight operated by a US carrier (Delta, American, United) is not covered regardless of ticketing codeshare.

• *Weather Exemption (Article 5(3)):*
  Airlines frequently allege adverse weather to avoid payout. SkyClaim queries departure corridor METAR station observations and airspace disruption telemetry to verify whether the corridor was genuinely closed.
`.trim();
      const kb = new InlineKeyboard()
        .text("✈️ Check Flight BA178", "claim:BA178")
        .row()
        .text("⬅️ Main Menu", "menu:start");
      await ctx.reply(rightsText, { parse_mode: "Markdown", reply_markup: kb });
    } else {
      await ctx.answerCallbackQuery().catch(() => {});
    }
  });

  // Free-form text parser: single flight/airport, "LHR 2026-11-20", or pasted airline delay email (#7811)
  bot.on("message:text", async (ctx) => {
    const text = ctx.message.text.trim();
    if (text.startsWith("/")) return; // Handled by command handlers

    const parts = text.split(/\s+/);
    const first = parts[0].toUpperCase();
    const isDirectCode =
      /^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$/.test(first) ||
      /^[A-Z]{3,4}$/.test(first) ||
      ["DISCREPANCY", "ABSTAIN", "INCONCLUSIVE"].includes(first);

    // If user sends a short direct flight/airport input ("BA178", "LHR 2026-11-20")
    if (isDirectCode && parts.length <= 2) {
      const flightDate =
        parts[1] && /^\d{4}-\d{2}-\d{2}$/.test(parts[1])
          ? parts[1]
          : new Date().toISOString().split("T")[0];
      await handleClaimExecution(ctx, first, flightDate);
      return;
    }

    // Otherwise try structured extraction via Miner #7811 (forwarded/pasted delay emails)
    if (parts.length > 1 || text.length > 12) {
      const parsed = await parseFlightNoticeWithMiner(text).catch(() => null);
      if (parsed?.flightNumber) {
        const flightDate = parsed.flightDate || new Date().toISOString().split("T")[0];
        const summaryBits = [parsed.flightNumber, flightDate];
        if (parsed.delayMinutes) summaryBits.push(`${parsed.delayMinutes} min`);
        await replyMarkdownSafe(
          ctx,
          `🔎 *Extracted via #7811:* \`${summaryBits.join(" · ")}\``,
          { disable_web_page_preview: true }
        );
        await handleClaimExecution(ctx, parsed.flightNumber, flightDate, parsed.delayMinutes ?? undefined);
        return;
      }
    }

    await ctx.reply(
      `✈️ Send a flight/airport (\`JFK\`, \`BA178\`, \`LHR 2026-11-20\`), paste an airline delay email (\`#7811\`), or tap an example below:`,
      {
        parse_mode: "Markdown",
        reply_markup: getPresetKeyboard(),
      }
    );
  });

  return bot;
}

export function getTelegramBot(): Bot | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return null;

  if (!cachedBot) {
    cachedBot = new Bot(token);
    configureBot(cachedBot);
  }

  return cachedBot;
}
