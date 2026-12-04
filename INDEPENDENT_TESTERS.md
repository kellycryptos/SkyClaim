# SkyClaim · Independent Community Feedback & Tester Log

This dossier logs genuine, unsolicited feedback, reproduction runs, and GitHub issues submitted by independent developers and community members for **SkyClaim** (Telegraph Hackathon Season II).

> **Evaluation Standard:** Only real, publicly verifiable feedback is recorded below. Each entry includes a direct link to the contributor's public comment, tweet, or GitHub issue. No paid, staged, or placeholder entries are permitted.

---

## 🧪 How Independent Testers Can Try SkyClaim

Testers can evaluate SkyClaim with zero wallet configuration:

1. **Web Cockpit:** Visit [https://skyclaimpro.vercel.app](https://skyclaimpro.vercel.app) and test the 1-click presets (`BA178`, `DL401`, `AF112`).
2. **Telegram Bot:** Open [t.me/SkyClaimprobot](https://t.me/SkyClaimprobot) and run `/claim BA178`.
3. **Local Zero-Config Run:**
   ```bash
   git clone https://github.com/kellycryptos/SkyClaim.git
   cd SkyClaim && npm install
   npm test
   npm run bot:sim
   ```
4. **Live On-Chain Settlement Checks:**
   - Base Sepolia live flight purchase: `npm run purchase:live`
   - Solana Devnet live flight purchase: `npm run purchase:consumer-solana`
   - GLEIF registry lookup: `npm run purchase:solana`

---

## 📝 Public Feedback & Community Testing Log

| Date | Contributor | Platform / Surface | Link to Public Comment / Issue | Key Observation / Bug / Critique | SkyClaim Remediation / Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-30 | [@AlphaBeastG](https://github.com/AlphaBeastG) (independent, non-crypto) | GitHub Issue · Web Cockpit · Telegram Bot | [Issue #1 — Independent review: web app, Telegram bot & CLI test suite](https://github.com/kellycryptos/SkyClaim/issues/1) | BA178/DL401/AF112 presets all pass ✅. Telegram bot fast. Bug: invalid flight code returns raw JSON error. Mobile: ledger tx hashes overflow. Toggle labels unclear to non-crypto users. Loading spinner shows no status text on slow WiFi. Overall 8.5/10. | Fixed in `b6bfde5`: friendly UI/bot error alerts, mobile ledger overflow wrap, and progressive loading timer. |
| 2026-11-30 | [@0xNexuz](https://github.com/0xNexuz) (independent, non-crypto) | GitHub Issue · Web Cockpit · Telegram Bot | [Issue #2 — Tried the web app and Telegram bot — works clean](https://github.com/kellycryptos/SkyClaim/issues/2) | Understood the product in <10s with no context. BA178/DL401/AF112 all correct. BaseScan receipt link verified live. Bug: Telegram invalid flight returns raw JSON. Mobile tx hashes overflow. "Base Sepolia / Solana Devnet" label confusing to non-crypto users. Overall 8/10. | Fixed in `b6bfde5` (friendly error alerts + mobile ledger overflow fix). |

---

## 💬 Submit Feedback

If you have tried the web app, Telegram bot, or CLI test suite, please share what worked and what broke:
- **GitHub Issues:** [Open a GitHub Issue](https://github.com/kellycryptos/SkyClaim/issues)
- **X / Twitter:** Tag `@kellycryptos` and `@Telegraphprotoc`
- **Telegraph Discord:** Post in the hackathon feedback channel
