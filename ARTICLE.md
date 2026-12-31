# VoiceBridge: I Talk Like a Mess, So I Built an App That Organizes the Mess

**Category:** #daily-life-enhancement
**Live app:** https://main.d23dvz2tej7ol4.amplifyapp.com/
**GitHub:** https://github.com/himafayez001-ui/voicebridge
**Demo video:** VIDEO_LINK_TBD (to be replaced with the public LinkedIn/X post link before publishing)

## Overview

VoiceBridge turns messy Arabic/Egyptian voice notes into organized tasks —
dates, times, amounts, people, priorities and categories — then produces a
WhatsApp-ready summary and a downloadable calendar file. It runs entirely in
the browser, is hosted on AWS Amplify, and costs $0 to run.

## The problem: my best ideas arrive as rambling voice notes

I run my life the way millions of Arabic speakers do: by talking. In the car,
in the kitchen, between two other things, I record a voice note to myself that
sounds something like this:

> "Tomorrow at three thirty in the afternoon I really have to call Ahmed about
> the project, and pay 2,500 pounds for the apartment rent, and don't forget
> to buy milk and bread from the supermarket."

That one breath contains three tasks, a date, a time, a person, and a payment.
And then… it just sits there. Voice notes are where tasks go to be forgotten.
To use one, I have to replay it, pause it, and manually type everything into a
to-do app — which is exactly the friction that made me record a voice note
instead of typing in the first place. Most task apps assume you will sit down
and fill in neat fields: title, due date, priority. Real life, especially in
Egyptian Arabic, does not arrive in neat fields. It arrives as one long,
comma-free sentence with "بكرة" (tomorrow), "الساعة 3 ونص العصر" (3:30 in the
afternoon), and "متنساش" (don't forget) all tangled together.

So for the AWS Amplify Your Ideas hackathon, I built **VoiceBridge** (جسر
الصوت, "the voice bridge"): you talk or paste exactly the way you speak, and
it hands you back organized tasks — with dates, times, amounts, people,
priorities, a WhatsApp-ready summary, and a calendar file you can download.

## The aha moment: Arabic time is a language, not a format

My first instinct was to reach for an AI API. Then I actually listened to how
Egyptians say the time, and I realized the interesting problem was not
transcription — browsers can already do that — it was *interpretation*.

"الساعة 5 إلا ربع" means "five minus a quarter": 4:45. "3 ونص" is 3:30.
"12 الضهر" is noon. "7 بالليل" is 7 PM. And here is the subtle one: if someone
says "الساعة 5 إلا ربع اجتماع" ("a meeting at five-minus-a-quarter") with no
morning or evening marker at all, every Egyptian knows it means 16:45, not
04:45 — nobody schedules a meeting at a quarter to five in the morning.
Hours one to seven with no day-part are PM by cultural default, unless you
are talking about waking up.

That was the aha: **the rules were already in the language.** I did not need a
paid model to guess; I needed to write down how my own dialect actually works.
The same applied everywhere. "بكرة" is tomorrow, "بعد بكرة" is the day after,
"يوم الخميس" is next Thursday. "2 ألف جنيه" is 2,000 pounds, and "٥٠٠" with
Arabic-Indic digits is still 500. "لو فضيت" ("if you get free time") means low
priority; "ضروري" and "متنساش" mean drop everything. Even splitting one
rambling sentence into tasks follows a pattern: Egyptians chain actions with
the conjunction و attached directly to the next verb — "وادفع… ومتنساش
تشتري…" — so the splitter looks for exactly that.

There was a second, smaller aha hiding in the code. JavaScript's `\b` word
boundary is ASCII-only, so it silently fails after Arabic letters. My task
splitter looked correct and did nothing, until I replaced `\b` with explicit
lookaheads for spaces and Arabic commas. It is a tiny detail, but it is the
kind of detail that decides whether software works in your language or merely
near it.

## How I built it

VoiceBridge is three static files — `index.html`, `styles.css`, `app.js` —
hosted on AWS Amplify. The interface is Arabic-first and right-to-left, with
an English toggle. You can:

- **Record** with the Web Speech API (`ar-EG`) where the browser supports it,
  with live interim transcription;
- **Paste or type** a transcript, or tap one of four ready-made Egyptian
  examples — so the app works everywhere, even where speech recognition does
  not;
- Get **task cards** sorted by priority and due date, each with badges for
  date/time, amount, person, category (money, health, shopping, study, work,
  family) and priority;
- Copy or send a **WhatsApp summary** with per-currency totals — because in
  Egypt, WhatsApp is where plans actually get shared;
- Download an **`.ics` calendar file** with 30-minute reminders;
- Keep everything **on-device** in `localStorage`. Nothing is uploaded,
  because there is no server to upload to.

The extraction engine is pure JavaScript with no dependencies, which means it
also runs under Node: `node test.js` executes 17 assertions over Arabic
examples, from "٥٠٠ جنيه" to "5 إلا ربع". Testing in my own dialect, with the
phrases I actually say, caught real bugs before any user could — including a
classic where "يوم 5 يناير الساعة 7 بالليل" (January 5, 7 PM) was first read
as 5 PM, because the parser grabbed the day number instead of the hour after
"الساعة".

### Amplify, backend, auth, database and storage — honestly

VoiceBridge is hosted on **AWS Amplify Hosting** (us-east-1) as static files
over HTTPS — HTTPS matters, because the microphone requires a secure context.
It was first deployed by manual zip upload; the repo now also carries an
`amplify.yml` build spec for Git-based deploys (the build runs the syntax
check and the 17 extraction tests) and a `customHttp.yml` with security
headers (CSP, HSTS, X-Frame-Options, Referrer-Policy, and a
Permissions-Policy that allows the microphone only for this origin).

There is **no backend, no authentication, no database and no cloud
storage** — and that is a deliberate design decision, not an omission I am
hiding. Extraction is deterministic Arabic language rules running in the
browser; tasks persist in `localStorage` on the user's own device. Voice
notes are personal, so nothing leaving the phone is a feature: it is also
why the running cost is exactly zero at any scale. The trade-off is real
too — no cross-device sync — and a future version could add optional
Amplify backend auth + data sync for users who want it. This version does
not pretend to have it.

### AWS Agent Toolkit

I used the AWS Agent Toolkit's `aws-amplify` skill, installed with the
official AWS CLI: `aws agent-toolkit add-skill --skill-name aws-amplify`
(skill v3, installed 2026-12-31; `aws agent-toolkit list-installed-skills`
shows it installed for Kiro at `~/.kiro/skills/aws-amplify/SKILL.md`).
Honest timeline: the app was built on 2026-12-26 and first deployed on
2026-12-31; the skill was installed afterwards and used to refine and
verify the deployment — I read its Amplify Hosting guidance and applied the
security-headers and build-spec hardening described above. The full command
output is committed in the repo at `docs/agent-toolkit-proof.txt`.

### AI development tools

VoiceBridge was built with Muse (Meta's AI agent) as my development
partner: idea comparison against the judging criteria, the extraction
engine, the 17 Arabic tests, this article, and the deployment steps. The
product itself uses no AI API at runtime — the dialect rules are
hand-written, deterministic and testable.

## Screenshots

![VoiceBridge home — paste or record an Egyptian voice note](docs/screenshot-1-home.png)

![Organized tasks with dates, amounts, people and priorities](docs/screenshot-2-tasks.png)

![WhatsApp summary and calendar export](docs/screenshot-3-whatsapp.png)

## A tip and a resource that helped

My tip: **build the fallback first.** Browser speech recognition is genuinely
uneven — great in Chrome and Edge, partial or missing elsewhere. Instead of
treating paste-and-examples as a sad backup, I made them a first-class input,
and I am explicit in the UI and the README about where recording works. The
demo never depends on a microphone behaving, and neither does a user on an
unsupported browser. Progressive enhancement is not a compromise; for a
hackathon demo, it is insurance.

The resource I leaned on most was MDN's documentation for the Web Speech API
and `SpeechRecognition` — especially the interim-results model, which lets
users watch their words appear and correct them before organizing. Pairing
that with Amplify Hosting's static deployment meant I could go from a folder
of files to an HTTPS URL — which the microphone requires — without configuring
a single server.

## What I learned

I learned that "just use AI" can be a way of skipping the actual problem. The
hard, valuable part of VoiceBridge was not generating text; it was respecting
how a dialect encodes time, money, urgency and people, and turning that into
deterministic rules I can test. Rule-based extraction is instant, private,
free, and — when it is wrong — wrong in ways I can find with a test and fix
with a rule. I also learned to be honest about limits in the product itself:
the app says plainly when your browser cannot listen, and the README documents
assumptions like the PM default instead of hiding them.

Finally, deploying on Amplify taught me how far static hosting goes. No build
step, no environment variables, no backend resources — push the files, get an
HTTPS site. For an idea whose whole value is in the browser, that is exactly
the right amount of cloud.

## Running cost: zero, on purpose

VoiceBridge costs **$0 to run**. It is static files on the AWS Amplify free
tier: no API calls, no database, no functions, no per-request billing, and no
third-party keys to leak or rotate. Speech recognition, where available, is
provided by the user's own browser. Storage is the user's own device. If a
thousand people use it tomorrow, the bill is still zero — and their voice
notes never leave their phones. For a tool built from my own messy voice
notes, that combination of free, private and instant is not a limitation.
It is the whole point.
