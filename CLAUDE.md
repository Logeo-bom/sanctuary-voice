# CLAUDE.md

Guidance for Claude (CLI, web, or any machine) working on this repo. Read this first every session.

## What the app is

**Sanctuary Voice** — a real-time speech translation web app for live church services. A preacher
speaks; the app shows captions and can speak a translation into the listener's earphones. It is
also installable as an Android app via Capacitor. Built for the field: it must keep working when the
venue's internet is weak or drops entirely.

- Live site: https://sanctuary-voice.vercel.app (auto-deploys from `main` on Vercel)
- Stack: React + TypeScript + Vite + Tailwind. Serverless API functions under `api/` (Vercel).
  Android wrapper via Capacitor in `android/`.
- Package name is `church-voice-translator-app`; product name is Sanctuary Voice.

## How translation works (the pipeline)

1. **Cloud speech-to-text** is the default. Deepgram (Nova) handles most languages over a live
   WebSocket (`src/services/deepgramLiveWebSocket.ts`).
2. **Chirp** (Google Cloud Speech-to-Text Chirp 2) handles languages Deepgram has no model for —
   Cebuano/Bisaya and 15 regional dialects, all verified against Google's supported-language list.
   Listed in `src/constants/chirpLanguages.ts` (`CHIRP_LANGUAGE_MAP`). Server: `api/chirp-transcribe.ts`.
   (Only add a code Google's Chirp list actually supports — unsupported codes fail when spoken.)
3. **Translation** goes through DeepL / Gemini / Google via the serverless proxies in `api/`.
4. **On-device offline fallback** (`src/services/offlineEdgeTranslator.ts`, Whisper + NLLB models)
   runs when the cloud is unreachable. Three independent safety nets switch to it:
   - the browser `offline` event (instant),
   - a cloud-health probe every 20s that flips to on-device and recovers on its own,
   - consecutive-failure counters.
   Operators see this as a **Cloud Mode / Offline Mode** badge. Offline Mode is normal, not a failure.

## Key features

- 66-book Bible lookup drawer and spoken verse detection with 📖 caption markers
  (`src/services/scriptureService.ts`, `src/components/ScriptureMarker.tsx`).
- 15 regional dialects + matching mission packs (`src/constants/missionPacks.ts`): Cebuano/Bisaya,
  Africa (Swahili, Yoruba, Igbo, Hausa, Amharic, Zulu, Shona), Asia/Pacific (Javanese, Sundanese,
  Tamil, Telugu, Burmese, Khmer, Lao, Nepali). The other Philippine regional languages (Hiligaynon,
  Ilocano, Waray, Bicolano, Kapampangan) were removed — no Google STT model supports them.
- Share QR for the audience to read captions in their own browser (`?listen=<id>`), and a Broadcast
  Overlay for OBS/ProPresenter (`?obs=<id>`).

## Chirp operator access code

Chirp costs money, so those languages require an operator code. It is **never** built into the app
or bundle (the web app is public). Operators enter it in an in-app card; they can tick "Remember on
this device". Full rules in `CHIRP_SECURITY.md`. The code is set server-side as
`CHIRP_OPERATOR_ACCESS_CODE`.

## Commands

```bash
npm run dev            # local dev server
npm run build          # tsc -b && vite build (type-check + production build)
npm test               # vitest run (26 files, 159 tests at last count)
npm run lint           # oxlint (warnings only; keep it error-free)
npm run android:sync   # build web + copy into the Android project
```

### Build the team test APK

```bash
npm run android:sync
cd android && ./gradlew assembleDebug
# output: android/app/build/outputs/apk/debug/sanctuaryvoicetest.apk
```

Debug builds are named `sanctuaryvoicetest.apk` on purpose (set in `android/app/build.gradle`) for
team testing before any Play Store release. Remove that block before a Play Store release.

## Conventions (important)

- **Pushing:** "push" here means push `main` to BOTH remotes — `origin` (Logeo-bom/sanctuary-voice)
  and `jason` (jasonvelasquez1410/sanctuary-voice). Vercel deploys from these. `origin` is
  configured with two push URLs, so `git push origin main` usually reaches both.
- Commit only when asked. Do not commit the untracked `.awb/` or `.junie/` folders.
- Keep `npm test`, `npm run build`, and `npm run lint` green before pushing.

## Server environment variables (set in Vercel, never in the client bundle)

`DEEPGRAM_API_KEY`, `DEEPL_API_KEY`, `GEMINI_API_KEY`, `CHIRP_OPERATOR_ACCESS_CODE`,
`GOOGLE_CHIRP_SERVICE_ACCOUNT_KEY`, `GOOGLE_CHIRP_PROJECT_ID`, `GOOGLE_CHIRP_LOCATION`.

## Current state / open items (keep this updated)

- Code builds and all tests pass. Reconnect now uses exponential backoff (not a 1.2s loop).
- Cloud/Offline switching: instant OS `offline` event for hard disconnects; the 20s cloud-health
  probe needs 2 consecutive failures (~40s) before pulling a working session offline, so one blip
  doesn't flap it. The probe measures reachability, not HTTP success (a 403 still counts as
  reachable) — see the comment on `probeCloudConnectivity` in `src/utils/cloudHealth.ts`.
- Mic drop-out auto-recovery: when the engine reports `mic-ended`, App re-acquires the mic once
  automatically (deferred ~1s so `isListening` settles) before asking the operator to tap; a drop
  that recurs within ~5s of recovery falls through to the manual prompt to avoid a tight loop.
- Deepgram live socket has a stall watchdog (`src/utils/socketStall.ts` + the watchdog in
  `deepgramLiveWebSocket.ts`): if the socket stays open and audio is flowing but no inbound data
  arrives for ~12s (a silently half-open connection), it forces a reconnect via the normal
  onclose→backoff path. Does not fire during a genuine idle/silent stretch (no audio being sent).
- Screen stays awake while listening (`src/utils/screenWakeLock.ts`, Screen Wake Lock API) so a
  tablet/phone doesn't dim and lock mid-service; re-acquired on visibilitychange (the OS drops the
  lock when the page hides) and degrades silently where unsupported.
- Real-time audio coaching (`src/utils/audioCoach.ts`): while listening, the live meter + caption
  gap drive a plain-language tip to raise Distance Boost (faint speech staying under the caption
  gate) or lower it (sustained clipping). The capture taps post-pre-amp, so Distance Boost really
  does lift a quiet/distant speaker into transcription.
- Session recovery (`src/services/sessionRecovery.ts`) offers a one-tap "Resume previous session?"
  after a crash/reload. It validates the snapshot's languages against the current build and drops
  any that reference a removed/unsupported language, so it can never resume into a dead code.
- Dialect codes verified against Google's supported-language list: the 5 unsupported Philippine
  regional languages were removed; the remaining 15 + Cebuano are all confirmed `chirp_2`.
- **Not yet proven by a real test:** live Cebuano accuracy; real-speech accuracy of the 15 dialects;
  offline-pack quality; battery/heat over a full service.
- `scripts/run-golden-benchmark.ts` (`npm run test:benchmark`) is a **placeholder** scaffold: it
  feeds ground truth back in, so it does not measure real recognition and is intentionally NOT a CI
  gate. Real accuracy needs a live field test. See the header comment in that file.
- Test guides: `OFFLINE_FIELD_TEST.md` (offline check) and `SUNDAY_OPERATOR_CHECKLIST.md`
  (run-the-phone checklist).
