# VoiceBridge — جسر الصوت 🎙️

**Messy Arabic/Egyptian voice notes in → organized tasks out.**
Record (where the browser supports it), paste a transcript, or tap a ready
example — VoiceBridge extracts **dates, times, amounts, people, actions and
priorities** with real Arabic-language rules, then produces a WhatsApp-ready
summary and a downloadable `.ics` calendar file.

Built for the **AWS Amplify Your Ideas** hackathon (category: **#daily-life-enhancement**).

- **Live app:** https://main.d23dvz2tej7ol4.amplifyapp.com/
- **Repository:** https://github.com/himafayez001-ui/voicebridge
- **License:** MIT (see `LICENSE`) Pure static files:
no build step, no backend, no API keys, no paid APIs. Everything runs in the
browser and tasks persist in `localStorage` — nothing leaves the device.

## Architecture overview

```
Browser (only runtime)
  index.html   RTL-first Arabic UI + English toggle
  styles.css   responsive UI, no framework
  app.js       ├─ pure extraction engine (Node-testable, no dependencies)
               │    Arabic date/time/amount/person/priority/category rules
               └─ browser UI: Web Speech API (ar-EG) with paste/example
                  fallback, task cards, WhatsApp summary, .ics export
  localStorage task + language persistence (on-device only)

AWS Amplify Hosting (us-east-1)
  static hosting over HTTPS, manual zip deploy of the three site files
  amplify.yml      build spec for Git-based deploys (runs tests in build)
  customHttp.yml   security headers (CSP, HSTS, X-Frame-Options, ...)
```

There is deliberately **no backend, authentication, database or cloud
storage**: extraction runs entirely in the browser, so voice notes never
leave the device and running cost is $0. Persistence is `localStorage`.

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

No install needed. Either open `index.html` directly, or serve it (recommended,
so speech recognition gets a secure-ish context):

```bash
cd voicebridge
python3 -m http.server 8000
# open http://localhost:8000
```

Run the extraction tests (Node, no dependencies):

```bash
node test.js        # 17 assertions over Arabic examples
node --check app.js # syntax check
```

## Deploy on AWS Amplify (free tier)

VoiceBridge is three static files, so Amplify Hosting's free tier covers it
with room to spare:

1. Push this folder to a GitHub/GitLab/Bitbucket repo (or zip it for manual deploy).
2. AWS Console → **Amplify** → *Create new app* → *Host web app*.
3. Connect the repo and branch (or *Deploy without Git provider* and drop the zip).
4. Build settings: **none needed** — no build command, output directory = repo root
   (the folder containing `index.html`). If Amplify suggests a framework preset,
   choose “no framework / static”.
5. Deploy. You get an `https://…amplifyapp.com` URL with HTTPS by default —
   which also matters for the microphone (see limits below).

No environment variables, no Amplify backend resources, no functions.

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
- Data lives only in the browser's `localStorage`: clearing site data deletes
  tasks, and there is no sync between devices. That is a deliberate
  privacy/cost trade-off for this version.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure (RTL-first) |
| `styles.css` | Responsive glass/gradient UI |
| `app.js` | Extraction engine (pure, Node-testable) + browser UI |
| `test.js` | `node test.js` — extraction assertions |
| `ARTICLE.md` | Hackathon article (English) |
| `DEMO_SCRIPT.md` | Demo video script (target ~90 seconds, max 2 minutes) |
| `amplify.yml` | Amplify build spec (static; tests run in build) |
| `customHttp.yml` | Amplify security headers |
| `LICENSE` | MIT license |
| `docs/agent-toolkit-proof.txt` | AWS Agent Toolkit install proof + honest timeline |

## Cost

**$0 to run.** Static hosting on the Amplify free tier, no APIs, no database,
no per-request billing. See `ARTICLE.md` for the full breakdown.

## AWS Agent Toolkit

The `aws-amplify` skill was installed with the official AWS CLI command
`aws agent-toolkit add-skill --skill-name aws-amplify` (v3, 2026-12-31) and
used to refine/verify the deployment (security headers, build spec). Full
command output and an honest timeline are in
`docs/agent-toolkit-proof.txt`. The skill was installed after the initial
build and first deployment; it was not used to write the original app.
