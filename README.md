# VoiceBridge — جسر الصوت 🎙️

**Messy Arabic/Egyptian voice notes in → organized tasks out.**
Record (where the browser supports it), paste a transcript, or tap a ready
example — VoiceBridge extracts **dates, times, amounts, people, actions and
priorities** with real Arabic-language rules, then produces a WhatsApp-ready
summary and a downloadable `.ics` calendar file.

Built for the **AWS Amplify Your Ideas** hackathon (category: **#daily-life-enhancement**).

- **Live app:** https://main.d23dvz2tej7ol4.amplifyapp.com/
- **Repository:** https://github.com/himafayez001-ui/voicebridge
- **License:** MIT (see `LICENSE`)

**Privacy-first:** extraction runs in the browser and tasks persist in
`localStorage`. Sync to an AWS Amplify Gen 3 backend is **optional and OFF
by default** — nothing leaves the device until a user turns sync on and
signs in (see [Optional sync](#optional-sync-aws-amplify-gen-3-backend)).

## Architecture overview

```
Browser
  index.html   RTL-first Arabic UI + English toggle
  styles.css   responsive UI, no framework
  app.js       ├─ pure extraction engine (Node-testable, no dependencies)
               │    Arabic date/time/amount/person/priority/category rules
               └─ browser UI: Web Speech API (ar-EG) with paste/example
                  fallback, task cards, WhatsApp summary, .ics export
  sync.js      optional-sync client (@aws-amplifygen3/backend-client-js),
               bundled from sync-src.mjs by build.js; inert while sync is off
  localStorage task + language persistence (on-device by default)

AWS Amplify Gen 3 (amplify.jsonc)
  deploy       npm ci + node build.js -> public/ (static site + sync.js with
               AMPLIFY_BACKEND_URL / AMPLIFY_BACKEND_PUBLISHABLE_KEY inlined)
  backend      managed Postgres + email/password sign-in
  migrations/  public.tasks: grants, RLS enabled, owner-only policies
               ((select auth.uid()) = owner_id); no anon access
  amplify.yml / customHttp.yml
               classic Amplify Hosting build spec + security headers
               (CSP connect-src allows https://*.backend.amplify.app)
```

Extraction always runs in the browser. The backend is used **only** when a
user opts in to sync and signs in; with sync off (the default) the app is
exactly the original on-device version.

## Features

- 🎙️ **Voice input** via the Web Speech API (`ar-EG`) with live interim text
- ✍️ **Paste/type fallback** + 4 one-tap Egyptian examples (works everywhere)
- 🗓️ **Arabic date rules**: بكرة، بعد بكرة، النهارده، يوم الخميس، الأسبوع الجاي،
  5 يناير، 25/12, يوم 5…
- 🕐 **Arabic time rules**: الساعة 3 ونص العصر، 5 إلا ربع، 12 الضهر، 7 بالليل،
  الساعة تلاتة ونص (word numbers), كمان ساعتين
- 💰 **Amounts**: 2500 جنيه، ٥٠٠ جنيه (Arabic-Indic digits), 2 ألف، 100 دولار
- 👤 **People**: common Arabic names + لأحمد / للمدير attached-preposition forms
- 🔴 **Priorities** from urgency words (ضروري، لازم، متناسش) and due-date proximity;
  لو فضيت → low
- 🏷️ **Categories**: money, health, shopping, study, work, family
- 📲 **WhatsApp summary** (copy or `wa.me` share) with per-currency totals
- 📅 **`.ics` calendar export** with 30-minute reminders
- 💾 **localStorage persistence**, done/delete, clear-done/clear-all
- 🌍 **Arabic RTL UI with an English toggle**, fully responsive

## Run locally

```bash
cd voicebridge
npm ci            # backend client SDK + esbuild (Node >= 22.12)
npm run build     # assembles public/ (sync placeholders without a backend)
python3 -m http.server 8000 --directory public
# open http://localhost:8000
```

Opening `index.html` directly still shows the on-device app, but `sync.js`
comes from the build, so serve `public/` for the full page.

Run the extraction tests (Node, no dependencies):

```bash
node test.js        # 17 assertions over Arabic examples
node --check app.js # syntax check
```

## Optional sync (AWS Amplify Gen 3 backend)

Sync is **off by default**. Turning it on asks for email/password sign-in
(Amplify backend auth); then tasks reconcile with `public.tasks` in the
backend's managed Postgres — pull, merge (newer `updated_at` wins), push,
prune — through `@aws-amplifygen3/backend-client-js`. Row level security
keeps every row visible only to its owner; signed-out callers have no grant
at all. Turning sync off stops all traffic; previously synced rows stay in
the user's account until deleted there.

The backend URL and publishable key are **build-time config**, never
committed: `build.js` inlines `AMPLIFY_BACKEND_URL` and
`AMPLIFY_BACKEND_PUBLISHABLE_KEY`, which an Amplify Gen 3 deployment of an
app with a backend sets automatically (the publishable key is client-safe;
RLS is the protection). A build without them inlines empty placeholders and
the UI honestly reports sync as not available on that deployment.

### Deploy the full-stack version (Gen 3)

Needs AWS credentials for the target account (e.g. `aws login` as the
account owner; no IAM users/keys are created by this repo):

```bash
aws amplifygen3 app list                 # verify credentials + region
aws amplifygen3 app get --app voicebridge  # check the name is this app's
aws amplifygen3 deploy                   # preview: creates backend, applies
                                         # migrations/, builds with backend
                                         # URL/key inlined, prints Visit URL
# check preview, then production only with the owner's go-ahead:
aws amplifygen3 deploy -e production
```

Local backend development needs Docker/Finch:
`aws amplifygen3 local init --type fullstack`, then
`aws amplifygen3 local run` (applies migrations, trusts the dev server,
sets the two backend variables for the build).

**Status:** the live URL above is the classic Amplify Hosting deployment
(static, sync not yet enabled there). The Gen 3 backend in this repo is
implemented and locally validated (build, tests, UI smoke test) but still
needs the credentialed deploy above to go live.

## Honest limits — speech recognition

- The Web Speech API (`SpeechRecognition`) is **not available in every browser**.
  It works in Chrome/Edge (desktop and Android). Safari and Firefox support is
  partial or absent at the time of writing.
- Where it is unavailable, the record button is disabled with an explanation,
  and **paste/type + examples keep the full app working** — extraction,
  priorities, WhatsApp and `.ics` never depend on the microphone.
- Recognition quality for Egyptian dialect depends on the browser vendor's
  service; VoiceBridge asks for `ar-EG` and shows interim results so users can
  fix the text before organizing. It is a convenience input, not a guarantee.
- Microphone access requires HTTPS (Amplify provides it) or `localhost`.
- Extraction is rule-based, not an LLM: it is fast, free, private and
  predictable, but unusual phrasings can be missed. One documented assumption:
  hours 1–7 with no day-part (“الساعة 5 إلا ربع اجتماع”) are read as PM
  (16:45), except wake-up phrases. People detection uses a common-names list
  plus patterns, so rare names may be missed.
- By default data lives only in the browser's `localStorage`: clearing site
  data deletes tasks. Cross-device sync exists only as the opt-in above,
  and only on a deployment whose Gen 3 backend has been deployed.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure (RTL-first) |
| `styles.css` | Responsive glass/gradient UI |
| `app.js` | Extraction engine (pure, Node-testable) + browser UI |
| `test.js` | `node test.js` — extraction assertions |
| `ARTICLE.md` | Hackathon article (English) |
| `DEMO_SCRIPT.md` | Demo video script (target ~90 seconds, max 2 minutes) |
| `sync-src.mjs` | Optional-sync client source (Gen 3 backend SDK) |
| `build.js` | Assembles `public/`, bundles `sync.js`, inlines backend config |
| `amplify.jsonc` | Amplify Gen 3 app config (deploy + backend auth) |
| `migrations/` | Backend schema: `public.tasks`, grants, RLS, owner policies |
| `amplify.yml` | Classic Amplify Hosting build spec (tests run in build) |
| `customHttp.yml` | Amplify security headers |
| `LICENSE` | MIT license |
| `docs/agent-toolkit-proof.txt` | AWS Agent Toolkit install proof + honest timeline |

## Cost

**$0 to run on-device.** Static hosting on the Amplify free tier, no paid
APIs. The optional-sync backend (managed Postgres + sign-in) is designed
for the Amplify free/Basic tier; a deployed backend's actual cost depends
on the account's plan and usage. See `ARTICLE.md`.

## AWS Agent Toolkit

The `aws-amplify` skill was installed with the official AWS CLI command
`aws agent-toolkit add-skill --skill-name aws-amplify` (v3, 2026-12-31) and
used to refine/verify the deployment (security headers, build spec) and to
implement the optional-sync Gen 3 backend (migration, RLS policies, SDK
client) following the skill's backend references. Full
command output and an honest timeline are in
`docs/agent-toolkit-proof.txt`. The skill was installed after the initial
build and first deployment; it was not used to write the original app.
