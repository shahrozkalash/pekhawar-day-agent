# Pekhawar Day Agent

**GDG Peshawar BuildSprint 2026 — Category 4: AI Agents for Local Experiences**
Built solo by Sheroz Mutimeer with Google AI Studio (Build mode), deployed on Google Cloud Run.

**Live app:** https://pekhawar-day-agent-378059677483.asia-south1.run.app

> Note: the live URL runs on event Cloud credits, so it may go offline after the credits expire. The demo video and screenshots in the submission show the app running at this URL.

## What it does

Pekhawar Day Agent plans a full family day out in Peshawar — and replans it when the day breaks. Give it a family size, budget, number of young children, whether a grandparent cannot walk far, a start area/time, food preference, and interests. The agent then:

1. **Understands the request and hard limits** (budget cap, walking limit, children, start point).
2. **Checks 30 mock Peshawar venues** across Hayatabad, University Town, Saddar, Old City, Warsak Road, and Ring Road — opening/closing hours, cost per person, walking level, child-friendliness, indoor/outdoor (rain-safe) status, and offers with real conditions (valid days, minimum spend, expiry, excluded items).
3. **Estimates travel time and whole-family cost** for every candidate stop, including ride costs between areas.
4. **Builds two complete timed plans** (at least 4 stops each), compares them on total cost, remaining budget, travel time, walking, and indoor stops, recommends one, and explains which places were rejected and why.
5. **Asks for approval before any mock booking.** Nothing is ever booked or paid for real — the mock booking lives only in browser memory.
6. **Replans when reality changes.** The "Rain starts + next venue closes early" action keeps completed/still-valid stops, removes the closed venue, adds an indoor replacement, and rebuilds the remaining afternoon within the remaining money and time — showing before/after changes, new total, and remaining budget. The updated plan needs approval again before it locks.

Extra touches: Roman Urdu quick-fill examples (e.g. "5 log, 8000 budget, bachay hain, dada zyada chal nahi sakte") that fill the form using local rule-based parsing, and a "How the agent decided" panel that explains the recommendation, rejections, blocked offers, and replan changes from the actual computed data.

## How the agent plans, uses tools, and decides

This is not a chatbot and not a static recommendation list. The agent runs a visible multi-step pipeline, and each step's findings change what happens next:

- **Places/offers dataset (tool 1):** ~30 mock venues with hours, prices, walking level, child-friendliness, indoor status, and conditional offers. Venues that break a hard limit (high walking for the grandparent, not child-friendly, closed at the planned time) are filtered out with reasons shown.
- **Budget calculator (tool 2):** whole-family cost per stop, offer discounts applied only when every condition passes (right day, minimum spend met, not expired), ride costs, running balance after each stop, and remaining budget.
- **Route/time checker (tool 3):** travel minutes between areas, stop start/end times that respect opening hours, and no overlapping stops.
- **Planner + comparator:** builds two different complete plans from the eligible venues, scores them across cost, travel, walking, and rain-safety, and recommends one with an explanation of the trade-off.
- **Approval gate:** the plan cannot become a (mock) booking until the user approves; after a replan, approval is asked again.
- **Replanner:** on rain + early closure, it keeps what is done/still valid, drops the affected stop, searches remaining indoor venues that fit the remaining budget/time, and rebuilds only the afternoon.
- **Gemini (optional, server-side):** a "Summarize with Vertex AI" action can narrate the decision. Gemini is called only from the server through Google Cloud Agent Platform (Vertex AI) with Application Default Credentials — **no Gemini API key exists anywhere in this repo or the app**. Gemini is instructed to use only the computed facts passed to it, never to invent prices, hours, or places. If Vertex AI is unavailable, the app keeps working with the rule-based agent and shows an honest fallback message.

## Mock data disclosure

**All venues, prices, offers, travel times, and bookings are mock/demo data** created for this BuildSprint project. No real customer data was used, no real business data was scraped, and no real reservation, SMS, or payment ever happens. Venue names are illustrative.

## Tech and deployment

- React 19 + Vite + Tailwind CSS front end; Express server (`server.ts`) serving the built app and the Vertex AI endpoints.
- Gemini via `@google/genai` on Vertex AI (Agent Platform), server-side only, Application Default Credentials, project/location from `GOOGLE_CLOUD_PROJECT` / `GOOGLE_CLOUD_LOCATION`. No API key.
- Deployed on **Google Cloud Run, region `asia-south1`**, unauthenticated access, server listening on the `PORT` environment variable.
- Health check: `GET /api/health` returns `{"ok":true,"geminiMode":"vertex-ai-adc","configured":true,"usesApiKey":false}` on the live deployment.
- The four venue images are embedded as base64 data-URI modules under `src/assets/images/` so the repository is fully self-contained.

### Run locally

```bash
npm install --legacy-peer-deps   # needed because of a Vite/esbuild peer-version conflict
npm run dev                      # dev server (tsx server.ts)
# or production:
npm run build
npm start
```

Environment variables (see `.env.example` — never commit a real `.env`):

```bash
GOOGLE_CLOUD_PROJECT=your-gcp-project-id
GOOGLE_CLOUD_LOCATION=global
PORT=3000
```

Without Google Cloud credentials the app still runs fully on the rule-based agent; only the optional Vertex AI summary is unavailable, and the UI says so honestly.

## Test scenario and honest results

**Scenario:** family of 5, Rs 8,000 budget, 2 young children, grandparent cannot walk far, starting in Hayatabad at 10:00 AM on Saturday. Midday: rain starts and the next venue closes early.

**Results (26 Dec 2026):**

- 30 venues scanned → 26 eligible, 4 rejected (high walking / not child-friendly), 19 valid offers, 1 expired offer and 3 wrong-day offers correctly not applied.
- **Plan A:** Rs 5,869 total, 98 minutes travel, 3/4 indoor stops.
- **Plan B (recommended):** Rs 6,467 total, Rs 1,533 remaining, Rs 913 offer savings, 40 minutes travel, low walking, 4/4 indoor/rain-safe stops. It costs Rs 598 more than Plan A but saves 58 minutes of travel.
- Approval gate verified: mock booking confirmed inside the app only, no payment sent.
- **Rain + early-closure replan:** total Rs 6,467 → **Rs 6,457** (Rs 10 saved), Rs 1,543 remaining; 3 stops kept, 1 removed (the closed venue), 1 indoor replacement added; travel honestly increased from 40 to 76 minutes and the app shows that increase instead of hiding it. No overlapping stop times after the replan.
- **"Run Category 4 test" automated checks: 14/14 pass, 0 fail** in AI Studio (budget, opening hours, walking, child-friendliness, two-plan comparison, approval, replan kept/removed/added rules, no overlaps, offer conditions, remaining money — all computed from the mock data, not hardcoded). After Cloud Run deployment, the same test was run on the live URL and the checks showed PASS in a screen recording on 26 Dec 2026.

**Failures found and fixed during the build (honest log):**

- First version had **mobile horizontal overflow** — comparison table and recommendation text were cut off on a phone screen. Found in phone screenshots, fixed, and re-verified on device.
- One test run showed **7/14 pass, 7 pending** because the plan had been approved manually instead of through the test runner; running the actual "Run Category 4 test" button gave the full 14/14.
- A minimum-spend offer was correctly *skipped* (Rs 750 spend vs Rs 800 minimum) — kept as proof offer conditions are enforced, not just displayed.

**Known limitations:**

- Mock data only: prices, hours, and travel times are illustrative, not live.
- The Vertex AI narrative is optional and falls back to rule-based explanations. The live health check confirms Vertex AI is configured with no API key, but a successful live Gemini narrative call has not been separately proven beyond that configuration check — the rule-based agent is the guaranteed path.
- The live URL depends on event Cloud credits and may go offline when they expire.

## Open-source credits

Built with open-source libraries: [React](https://react.dev), [Vite](https://vite.dev), [Tailwind CSS](https://tailwindcss.com), [Express](https://expressjs.com), [Lucide](https://lucide.dev) icons, and Google's [`@google/genai`](https://www.npmjs.com/package/@google/genai) SDK. App generated and iterated in Google AI Studio Build mode during the event.
