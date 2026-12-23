# Tools on hand

The owner's proven toolbox. **Look here before building or asking:** if a tool below already does the job, use it (the "reuse before writing" rule in `kit/KIT.md`, applied to accounts and services instead of code).

Built Dec 19, 2026 from what the owner's repos (Game Plan, Plant Life, LoreKeep, LifeTracker, this template) and the owner's connected accounts actually show. **Last refreshed: 2026-12-19** (the monthly tune-up refreshes it; see "How to refresh" at the bottom). Only names are listed here: never keys, tokens, emails or account IDs (those live in GitHub secrets and host settings).

**How sure each line is:**
- **PROVEN** = used in shipped work, or a workflow that ran.
- **CONNECTED** = signed in to this Claude account and the tools are on, but no repo depends on it yet.
- **DECIDED** = chosen in `docs/DECISIONS.md` and written into a plan, but not yet signed in or tried.
- **UNVERIFIED** = reachable or mentioned, but a real test did not succeed.

Update this file in the monthly tune-up: move a line up a level when it is proven, delete a line when the account is gone.

## Code home and automation
| Tool | Level | What it shows | Where |
|---|---|---|---|
| GitHub (account, repos, branches, protected-by-hook `main`) | PROVEN | Five private repos (Game Plan, Plant Life, LoreKeep, LifeTracker, this template); the session has push rights on all five | all repos |
| GitHub Actions (click-only workflows, secrets, Node 22, `workflow_dispatch` inputs) | PROVEN | `Check and deploy` with beta / promote / rehearsal targets; Plant Life adds a daily health check | Game Plan, template, Plant Life |
| Git hooks (`.githooks/pre-push` push guard) | PROVEN | Refuses pushes to `main` and failing checks | all repos |
| Claude Code (cloud sessions, `SessionStart` hook, skills, `settings.json` allow/deny lists) | PROVEN | Skills `next`, `decide`, `kickoff`, `release`, `crash-course`, `tune-up`, `update-kit` | all repos |
| `gh` CLI | PROVEN | Works in cloud sessions for repo reads and writes | cloud sessions |

## Hosting and publishing
| Tool | Level | What it shows | Where |
|---|---|---|---|
| Google Apps Script (web app host and backend) plus `@google/clasp` 3.4.1 | PROVEN | Game Plan runs on it; beta and promote deployments; 10 MB project-size limit found and written down | Game Plan |
| Cloudflare Pages (free account, API token, picture and bundle host) | PROVEN | `game-plan-pics.pages.dev` serves pictures, music and class bundles; the deploy uploads to it | Game Plan |
| Vercel (hosting, branch previews, Instant Rollback, server functions) | PROVEN | Plant Life is connected and live (production branch `main`, no build step); the owner opened it on the iPhone; the daily health check watches the live address | Plant Life |
| Inno Setup (Windows installer) | UNVERIFIED | `installer/lorekeep.iss` exists but the project's own notes say it is untested | LoreKeep |
| PowerShell scripts (install, update, dev, restart) | PROVEN | Syntax-checked by LoreKeep's check suite when PowerShell is present (skipped with a warning in cloud sessions) | LoreKeep |
| cdnjs (CDN for libraries) | PROVEN | KaTeX maths loaded from it | Game Plan |

## Data and AI
| Tool | Level | What it shows | Where |
|---|---|---|---|
| Google Sheets, Drive, mail, caches and locks through Apps Script (`SpreadsheetApp`, `DriveApp`, `MailApp`, `PropertiesService`, `CacheService`, `LockService`) | PROVEN | The app's backend storage, parent emails, settings | Game Plan |
| Supabase (Postgres database, photo storage, row-level security) | DECIDED | Chosen for Plant Life; schema file written; still blocked on the owner's hand steps in `docs/SUPABASE-SETUP.md` (tables, keys, first sign-in); health check switched off until it exists | Plant Life |
| Cloudflare D1 (free database next to the Worker) | DECIDED | Chosen for Next Hot Thing on 2026-12-19 (never pauses; same Cloudflare account that already hosts Game Plan's pictures) | Next Hot Thing |
| YouTube Data API, eBay Browse API, Wikipedia Pageviews (free trend signals) | DECIDED | Chosen for Next Hot Thing; keys not made yet (`docs/OWNER-STEPS.md`) | Next Hot Thing |
| faster-whisper (speech to text, runs on the owner's own machine) | PROVEN | The default transcription engine in a shipping app (v0.30.x); a transformers fallback and a mock exist | LoreKeep |
| pyannote.audio 4 (who-spoke-when, needs a free gated Hugging Face page) | PROVEN | Default speaker separation; models are cached on the user's machine | LoreKeep |
| Ollama or any OpenAI-compatible server (local AI for recaps) | DECIDED | The default `llm` backend in LoreKeep's settings; cannot be tested from a cloud session | LoreKeep |
| sherpa-onnx (local speech and voiceprint models) with ffmpeg | PROVEN | Offline recording pipeline; the AI models and recordings are not on GitHub, so cloud sessions cannot run it on real audio | LifeTracker |
| Gemini API (Google AI Studio free key, one swappable AI module) | DECIDED | Plant ID and watering advice; key kept on the server only | Plant Life |
| Open-Meteo (free weather, no key) | DECIDED | Named in Plant Life's decisions | Plant Life |
| Google Cloud Text-to-Speech (Chirp 3: HD voices) | UNVERIFIED | Re-tested 2026-12-19 with the credential this Claude account injects: still 401, and the error says API keys are not accepted (it wants an OAuth token or service account). A spec exists (`docs/specs/48-sound.md` in Game Plan). Browser `speechSynthesis` is what ships today | Game Plan |
| Web push (VAPID keys) | DECIDED | Planned for watering reminders | Plant Life |

## Build and test tooling
| Tool | Level | Where |
|---|---|---|
| Node.js 22 (plain scripts, no build step, own check suite `kit/check.js`) | PROVEN | all repos |
| Python 3.12 (`build.py`, image and data helpers; FastAPI backend) | PROVEN | Game Plan, LoreKeep, LifeTracker |
| React 18 + TypeScript + Vite (website front end, built with `npm run build`) | PROVEN | LoreKeep |
| Playwright with Chromium (phone-size light/dark screenshots, browser tests) | PROVEN | Game Plan (`tools/screenshots.js`), LoreKeep (`check_all.py --full`) |
| Service worker and home-screen web app (PWA) | PROVEN | Plant Life, Game Plan |

## Connected Claude accounts (usable in any session)
| Connector | Level | Good for |
|---|---|---|
| Gmail | CONNECTED | Reading, drafting and labelling mail |
| Google Calendar | CONNECTED | Events and scheduling |
| Google Drive, Docs, Sheets, Slides | CONNECTED | Reading and editing the owner's Google files |
| Creative Claw | CONNECTED | Images, video, speech, music and sound effects |
| Claude artifacts (publish private pages) | CONNECTED | Shareable pages and dashboards |
| Claude Docs | CONNECTED | Living documents |
| Personal Finance | NOT ON in cloud sessions | Skip unless the owner turns it on |

Plugins on the account: none. Checked 2026-12-19: all connectors above show connected except Personal Finance.

## Skills on hand
| Skill | Level | Good for |
|---|---|---|
| The kit's own: `next`, `decide`, `kickoff`, `release`, `crash-course`, `tune-up`, `update-kit` | PROVEN | The work loop, one-question planning, new projects, monthly update |
| `kid-check` (the owner's own account skill) | PROVEN | Answering the kids' submissions in Game Plan |
| Creative Claw skills (image, video, voiceover, music, sound effects, film, edit, avatar) | CONNECTED | Media work through the Creative Claw connector |
| Google Workspace, docs, xlsx, pptx, docx, pdf | CONNECTED | Making and editing Google files and documents |
| Browser skills (built-in browser, Chrome), computer use | CONNECTED | Only work when the owner's own computer is linked; not in plain cloud sessions |
| deep-research, morning, skill-creator, import-memory, widget builders | CONNECTED | Available; no repo depends on them |

## Hardware and people (ask first)
- A friend's GPU PC reached by remote terminal is how the owner reaches real hardware. It is **not** the owner's machine, so ask once whether the owner is at it before planning anything that needs it. A local-AI swap for Gemini is parked until that PC is ready.

## Not signed in yet (do not assume)
Stripe or any payments, a domain registrar, email-sending services other than Gmail, error tracking, analytics, Netlify, Firebase, Twilio. If a project needs one, treat it as a new decision and run `/decide`.

## How to refresh (the monthly tune-up does this; say "refresh my tools" to do it any time)
1. Read the connector, skill and plugin lists for this account (`ListConnectors`, `ListSkills`, `ListPlugins`) and update the "Connected Claude accounts" and "Skills on hand" tables.
2. List the owner's repos (`list_repos`). For any repo not named at the top, attach it read-only (`add_repo`), clone it shallow into its own folder, and read only its `README.md`, `CLAUDE.md`, `package.json` or `requirements*.txt`, `.env.example`, workflows and `docs/DECISIONS.md`.
3. Move a line up a level only on evidence in a repo or a test that worked (PROVEN needs shipped work or a workflow that ran). Re-test every UNVERIFIED line with one small request. Delete a line only when the owner says the account is gone.
4. Names only: never write a key, token, email or account ID here. Update the "Last refreshed" date, and say in the hand-off what changed.
