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
this device" (which now defaults to ON in the pop-up, so entering it once stops the prompt on that
device). Full rules in `CHIRP_SECURITY.md`. The code is set server-side as `CHIRP_OPERATOR_ACCESS_CODE`.

The client does **not** pre-prompt: it sends the chunk (with the code only if it has one) and lets the
server decide — it asks for a code only after a real `401`. So the gate can be turned off server-side
with no client change.

**Testing toggle — `CHIRP_REQUIRE_OPERATOR_CODE`:** set this to `false` in Vercel to turn the operator-code
gate OFF for a closed internal test (default/unset = ON = gated). With it off, no code is needed and the
app never prompts. **SECURITY:** while off, anyone who reaches `/api/chirp-transcribe` can use paid Chirp —
re-enable it (`true` / unset) and rotate `CHIRP_OPERATOR_ACCESS_CODE` after the test, and keep a tight
budget alert on the project meanwhile.

## Commands

```bash
npm run dev            # local dev server
npm run build          # tsc -b && vite build (type-check + production build)
npm test               # vitest run (55 files, 390 tests at last count)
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

**Shared debug signing key (2026-12-18):** team APKs are built only on the company MacBook or by
GitHub Actions, and both sign with the SAME debug key (the MacBook's `~/.android/debug.keystore`), so
builds install over each other without uninstalling. GitHub Actions decodes it from the repo secret
`DEBUG_KEYSTORE_BASE64` (set in BOTH repos). SHA-256 fingerprint starts `5F:33:B1:F9`. Never commit
the keystore. Debug/testing only — the Play Store release key is separate.

## Conventions (important)

- **Pushing:** "push" here means push `main` to BOTH remotes — `origin` (Logeo-bom/sanctuary-voice)
  and `jason` (jasonvelasquez1410/sanctuary-voice). Vercel deploys from these. `origin` is
  configured with two push URLs, so `git push origin main` usually reaches both.
- Commit only when asked. Do not commit the untracked `.awb/` or `.junie/` folders.
- Keep `npm test`, `npm run build`, and `npm run lint` green before pushing.

## Server environment variables (set in Vercel, never in the client bundle)

`DEEPGRAM_API_KEY`, `DEEPL_API_KEY`, `GEMINI_API_KEY`, `CHIRP_OPERATOR_ACCESS_CODE`,
`GOOGLE_CHIRP_SERVICE_ACCOUNT_KEY`, `GOOGLE_CHIRP_PROJECT_ID`, `GOOGLE_CHIRP_LOCATION`.
Optional: `CHIRP_REQUIRE_OPERATOR_CODE` (`false` turns the Chirp operator-code gate OFF for a closed
test; default/unset = ON — see "Chirp operator access code"). `UPSTASH_REDIS_REST_URL` +
`UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` + `KV_REST_API_TOKEN`) make the QR caption relay
reliable across serverless instances — strongly recommended before using the QR page for real.
Cost protection (optional tuning): `ALLOWED_ORIGINS` (extra comma-separated site origins allowed to call
the paid API routes), `RATE_LIMIT_MINUTE_<ROUTE>` / `RATE_LIMIT_DAILY_<ROUTE>` where ROUTE is
TRANSLATE, TTS, DEEPGRAM_TOKEN, DEEPGRAM_TRANSCRIBE, GEMINI, SUMMARIZE, CHIRP or CRASH — see below.

## Current state / open items (keep this updated)

- **Session handoff (2026-12-15):** picking this up on another machine / in the browser (claude.ai/code).
  Latest commit on `main` is green (tests/build/lint); the team APK on Drive is auto-updated on every push (latest `156852f`, 2026-12-21; link
  below). Next things in flight: (1) write Tefanny the billing step-by-step — a free company-owned Gmail
  (no domain needed) → ONE company billing account → **she enters her own card** on Google's official page
  → point the Gemini project (then Chirp) at it; Gemini is the only key still blocked (402, needs billing).
  (2) Before the team installs: set `CHIRP_REQUIRE_OPERATOR_CODE=false` in Vercel + redeploy, then flip it
  back to `true` and rotate `CHIRP_OPERATOR_ACCESS_CODE` after testing. (3) Deferred: demo link/QR for the
  Partner One-Pager, Cebuano captions-only label, auto-TTS speaking the official verse. The ~4–5s Cebuano
  caption delay fix (shorter Chirp chunk window) still needs a live re-test.
- **Main-screen redesign (2026-12-15, from Bard's paper sketch; UI is 1st priority, the Cebuano delay
  re-test 2nd):** the screen now belongs to the translation and everything else lives behind **≡**.
  - Top: name + automatic Cloud/Offline badge + ≡. Language bar: **1 / 2** (who is talking; tapping 2
    turns on face-to-face and flips the languages, needs a concrete source, not Auto) · **Speaker
    language** → **Translate to**. Under Auto-Detect: "Detecting the language…" → "Hearing: <language>"
    (from the latest Speaker 1 caption; tap it to lock that language in) or "Not sure — pick it from the
    list" when no service actually identified it (`/api/translate` now returns `languageDetected`, so a
    fallback "en" is never shown as English; logic in `src/utils/detectedLanguage.ts`), plus a tip that
    Cebuano/dialects can't be auto-detected (Chirp needs the language up front).
  - Big **Text / Audio / Both** switch (`src/components/OutputModeSelector.tsx`, `src/utils/outputMode.ts`):
    Text = earphone voice off; Audio = captions hidden (calm "playing in your earphones" screen, verse
    banner still shows); Both = default. Derived from `speechConfig.enabled` + a `captions_hidden` flag so
    it can't drift from advanced settings.
  - Bottom: **Save / Share** · Mic · Distance Boost. After Stop with captions on screen, a one-time
    "Finished? Save / Share" prompt. Transcript = plain text (`src/utils/sermonTranscript.ts`), verses
    listed with BibleGateway links; shared through the native share sheet (`@capacitor/share`, new
    dependency, picked up by `cap sync` in the APK workflow) / Web Share, `.txt` download in browsers,
    or Copy.
  - **Detected verses link to BibleGateway** (`src/utils/bibleGatewayLink.ts`, version per listener
    language, e.g. NIV / APSD-CEB / MBBTAG; unknown language → site default) from the verse banner and
    each 📖 verse block. Plain `target=_blank` link, which Capacitor hands to the system browser.
    **Not yet proven:** whether Android keeps the mic + earphone audio running while the user is in the
    browser (Android silences background mic capture). Test on a real phone; the in-app verse block is
    the fallback if it doesn't.
  - **Distance Boost overhaul (Bard: "changing the boost didn't change anything / stopped
    translating").** Boost is volume only (raises speech AND noise/echo equally; recognizers normalize
    level), so it only matters for very faint speech; at +22 dB on a loud PA it overloaded into
    distortion, which is what broke recognition. Now: (1) a **safety limiter** (-3 dBFS, 20:1, 1 ms)
    sits between the compressor and the PCM capture in `churchAudioEngine.ts` — the meter stays
    pre-limiter so overload is still detected; (2) **Auto Boost** is the new default
    (`src/utils/autoBoost.ts`): every 2 s it averages voiced meter readings and steps ±3 dB toward
    -36…-16 dBFS, backing off 6 dB on sustained clipping (0–24 dB); the audio coach stays silent on Auto
    except "move closer" once Auto is maxed; (3) the bottom button cycles Auto → Front Row +2 → Pew +12
    → Back Row +22 → Auto, and ≡ → Listening has a fine 0–24 dB slider ("Custom") + Auto button. Choice
    persists per device (`sanctuary_voice_boost_v1`). Needs a live test in a real room.
  - **Sermon mode vs. face-to-face (2026-12-15, the app's original purpose: replace the stage
    interpreter and translate only the pastor).** With face-to-face OFF (default) the language bar
    says **Pastor speaks → I want it in** and the Speaker 1/2 buttons are hidden; they (and the
    "Speaker language → Translate to" labels) only appear with ≡ → Face-to-face ON.
  - **First launch asks "What do you want to do?"** (`src/components/ModeChooser.tsx`,
    `src/utils/talkMode.ts`), in the phone's language, with three big choices (updated 2026-12-17):
    **I'm visiting a church** (`appMode 'visit'`), **Talk with someone** (`'talk'`), **I run translation
    for my church or event** (`'sermon'` = the operator app). Remembered (`sanctuary_voice_app_mode_v1`),
    switchable in ≡ → Mode (Visiting · Talk · Church). Quick Start only shows in church mode.
  - **"I'm visiting a church" = `VisitModeView`** (2026-12-17): for a church that doesn't use Sanctuary
    Voice, so the visitor's own phone listens. Same big look as the QR page, in the visitor's language
    (`useListenerStrings(target)`): two big language buttons (The pastor speaks [Detect automatically] /
    I want it in), status in words, a "Does the church have a translation QR code? Scan it instead"
    card + sit-near-a-speaker / pick-your-dialect tips, one big **Start translating / Stop**, and the
    same A− · A+ · Volume · Help bar (Volume/Help reuse `SoundSheet`/`HelpSheet`; voice speed/volume
    write the app's real `speechConfig`, text size/dim share the QR page's per-phone settings). None of
    the church tools (Start the service, QR, cues, lyrics, Save/Share, listener count).
  - **Talk mode = split screen** (`src/components/TalkModeView.tsx`): phone flat between two people;
    bottom half = person 1, top half rotated 180° for person 2; each has their own language picker
    and Talk/Stop button and sees the whole conversation in their own language (`lineForLanguage`).
    Under the hood it's conversation mode: Talk for the other person swaps source/target
    (`applyTalkTurn`, target first then source = one socket reconnect); when both languages are
    Deepgram-detectable it's hands-free (auto-follow). Entering Talk saves the sermon pair and
    restores it on the way back; Talk forces the voice on (Text mode would leave the other person
    with nothing). **Self-echo guard:** in conversation mode the phone speaks out loud, so
    `EarphoneSpeechEngine.setPlaybackListener` → `ChurchAudioEngine.setCaptureMuted(true)` silences
    the recognizer (pre-amp → 0) while it talks, unmuting 450 ms after; Auto Boost changes don't
    unmute. Sermon mode (earphones) is never muted. Needs a real two-phone/two-person test.
  - **Pastor only is the default voice filter** (`voiceViewMode = 'pastor'`, `src/utils/pastorLock.ts`):
    only the pastor's voice is captioned, spoken and broadcast; other diarized voices (MC,
    congregation, a human interpreter) are hidden (`isFilteredOut`). The pastor is assumed to be the
    first voice Deepgram hears (`speaker_1`); a green chip "Pastor only — another voice was hidden ·
    Not the pastor? Switch voice / Show everyone" fixes a wrong guess (switch re-marks all lines so the
    screen, transcript and Companion follow). Face-to-face hides nothing. **Limit:** only the Deepgram
    live path separates voices — Chirp (Cebuano + dialects) and offline Whisper put everything on one
    voice, so a human interpreter talking into the same audio gets mixed in. Best fix is the sound
    source: a sound-desk feed of the pastor's mic (now step 1 of `SUNDAY_OPERATOR_CHECKLIST.md`).
  - **Churchgoer QR page = the main listener experience (2026-12-15).** `?listen=<id>`
    (`src/components/ListenerCaptionView.tsx`): a join screen (I want it in · Text/Audio/Both · Test
    voice · Start — the tap also unlocks audio on iPhone), choices remembered per phone
    (`src/utils/listenerSettings.ts`, dim/discreet ON by default, text size, voice volume for one-earbud
    listening). Each listener reads AND hears the sermon in THEIR language: the relay now carries
    `sourceLanguageCode`/`targetLanguageCode`, and `src/services/listenerTranslation.ts` translates the
    pastor's original words per line via `/api/translate` when the listener's language differs from
    the operator's (cost = one translation per line per such listener; server-side per-language cache
    is the next step if it grows). Earphone voice uses `EarphoneSpeechEngine` on the listener's phone.
    "Back to live · N new" on both the QR page and the main app reader.
  - **Operator cues** (`src/components/OperatorCueBar.tsx`): while sharing is on, a chip row
    (Worship / Prayer / Sermon / News / Offering / Stand / Sit) sets a cue that every QR listener and
    the TV display (`TvCaptionView`) show, translated into their language. Stand/Sit fade after 60 s.
  - **Worship lyrics** (2026-12-16): the operator keeps a song library on the phone
    (`src/utils/songLibrary.ts`, `src/components/SongLibraryModal.tsx`; localStorage
    `sanctuary_voice_songs_v1`) — title, lyrics language, lyrics with a blank line between parts, and
    optional church translations (same part order). Cue bar → 🎶 Lyrics → Show sets the Worship cue and
    publishes verse 1; `LyricsControlBar` steps Previous/Next/Stop. Relay field `lyrics` (sanitized in
    `sanitizeLyrics`, same 4 h window). Listeners/TV (`LyricsCard`, hook `useLyricsInLanguage`) see the
    verse in their language — original, the church's translation, or a machine translation labelled
    "to help you understand, not to sing" — with the original underneath to sing along. Lyrics are never
    spoken by the earphone voice. Copyright: the editor reminds churches to show lyrics under their
    licence (e.g. CCLI).
  - **CCLI — Phase 2 plan (researched 2026-12-16).** The original idea (become a SongSelect API
    partner so lyrics load automatically from a church's CCLI account) is **not available**: CCLI's
    own SongSelect Partner API docs say the partner program is retired and no new API partners are
    accepted (existing partners like ProPresenter/Planning Center keep access). Licence position: the
    CCLI Church Copyright License lets a licensed church translate an authorized song's lyrics into
    another language for worship use **where no published translation exists**; altering lyrics is
    not allowed — so today's design (church pastes licensed lyrics; church translation or a clearly
    labelled machine translation, worship use only) fits. Not legal advice; each church confirms its
    own licence. **Phase 2 (no API needed):** (1) CCLI song number + copyright line per song, shown
    under the lyrics; (2) import a SongSelect lyrics download file instead of copy/paste; (3) a
    song-usage report to help the church's CCLI copy reporting; (4) an official CCLI partnership only
    via a direct business conversation (company decision). Phase 1 = keep lyrics as built.
  - **Welcome & announcements / "I'm new here"** (2026-12-16): ≡ → Share live captions → Welcome &
    announcements (`src/components/ChurchInfoModal.tsx`, `src/utils/churchInfo.ts`; localStorage
    `sanctuary_voice_church_info_v1`) — written once in any language: welcome note, service times, who
    to talk to, up to 12 announcements. Published to the church QR channel as relay field `info`
    (`sanitizeChurchInfo`), which lives **30 days** (`INFO_TTL_SECONDS`, separate from the 4 h caption
    window) so a visitor scanning midweek still sees it; the app re-publishes it on every open. Visitors
    get a "👋 I'm new here · N announcements" button on the join screen and an ⓘ button while listening
    (`ChurchInfoSheet`, hook `useTranslatedInfo`) — everything machine-translated into their language,
    labelled. The editor warns it's public (no private numbers/addresses).
  - **Listener page speaks the visitor's language (2026-12-16):** every button, heading and cue on the
    QR page follows "I want it in" (`src/i18n/listenerStrings.ts`, hook `src/i18n/useListenerStrings.ts`).
    Cebuano, Tagalog/Filipino, Spanish, Korean and Chinese are hand-written into the app (instant, work
    offline); any other language machine-translates the English labels once via `/api/translate`
    (batches of 8, a label that loses a `{placeholder}` is dropped back to English) and caches them on
    the phone (`sanctuary_voice_ui_strings_v1_<lang>`). Arabic/Hebrew/Persian/Urdu flip the page
    right-to-left. The language list shows each language in its own name. Operator app stays English.
    To add a hand-written language: add its block to `BUILT_IN_LISTENER_STRINGS` (a test checks every
    key and placeholder).
  - **Senior-friendly overhaul (2026-12-17) — "every age can use it".** Visitor QR page
    (`ListenerCaptionView` + `src/components/listener/`): first visit is one question per screen
    (`ListenerSetup`: language as big native-name buttons → Hear it / Read it / Hear and read →
    "Can you hear the voice?" Yes/No with a 3-step sound fix → "Is this easy to read?" with a live
    sample); later visits show **Welcome back** + one big Start (`setupDone`). Live screen: big
    captions (default 32 px, 7 levels `TEXT_LEVEL_PX`, older lines step back), status in words
    ("Connected · the pastor is speaking" / "Reconnecting · keep this page open"), and four fixed
    bottom buttons **A− · A+ · Volume · Help**. Volume sheet = hear/read/both, louder/quieter, **slower
    voice** (0.85×), test voice, dim. Help sheet = can't hear (fix steps + test), text too small (+2),
    lost my place (back to live), change language / hear-read, and an English **usher card**. Dim no
    longer greys the text. Screen wake lock on the visitor page. Settings migrate old saves
    (`textSize` → `textLevel`, old users skip setup). ~45 new labels hand-written in ceb/tl/es/ko/zh.
    Step 1 also shows "Which language do you speak?" in every built-in language at once
    (`languageQuestionElsewhere`), because many Bisaya/Tagalog speakers' phones are set to English.
    **Bright screen** (2026-12-17): per-phone `bright` setting (default off — dark is calmer in church)
    offered on the "Is this easy to read?" step and in the Volume sheet (`ScreenChoice`), on the QR page
    and in visiting mode. Implemented as a `.sv-bright` theme class in `src/index.css` that remaps the
    dark slate palette to dark-on-light (plain CSS overrides Tailwind's utility layer). Colour meaning
    everywhere: blue = main action, green = yes/connected, yellow = help, red = stop/end only.
    **Printable QR card** (`src/utils/qrCard.ts`, ≡ → Church QR → Make printable card): A6 PNG with
    church name, big QR, "scan here" in 6 languages, 3 picture steps, earphones tip. **Operator:**
    **Start the service** panel with a ready check (internet, visitors' QR, mic) replaces the empty
    screen in sermon mode; while live, **"N listening · Spanish 7 · Korean 5"** chip + **Show QR**
    (full-screen QR for ushers); stopping mid-sermon asks **"End the service?"** first. Listener count:
    visitor phones send an anonymous random id + language on each poll (`?listener=&lang=`), the relay
    keeps them 60 s (Upstash sorted set `relay:<id>:listeners` / memory map), operator reads
    `?stats=1` every 15 s. Real-person check: `SENIOR_TEST_GUIDE.md`.
  - **Caption relay storage (`api/caption-relay.ts`) — ✅ DONE 2026-12-16:** Upstash Redis `sanctuary-voice-relay`
    (Vercel Marketplace, Free plan, iad1) is connected to the project (`KV_REST_API_URL`/`KV_REST_API_TOKEN`);
    verified with a two-phone test on mobile data. Background: in-memory on a
    serverless function only works when the operator and listeners hit the same warm instance, so
    listeners can randomly see nothing. The relay now uses **Upstash Redis** automatically when
    `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (or Vercel's `KV_REST_API_URL` +
    `KV_REST_API_TOKEN` from the Upstash Marketplace integration) are set in Vercel; otherwise it falls
    back to memory.
  - **Church QR — same every week** (≡ → Share live captions; `src/components/ChurchQrModal.tsx`,
    `src/utils/churchChannel.ts`): creates a permanent `church_<14>` relay session id + church name,
    remembered on the operator phone; with it set, sharing (and the cue bar) is ON automatically on
    every app load. The printed link has `?listen=<id>&church=<name>` and NO language — each visitor
    picks theirs (phone language is the first guess). Download QR PNG (browser) / share / copy;
    rename (old prints keep working); "make a new code" invalidates old prints. The relay only serves
    the last 4 h (`SERVICE_WINDOW_MS`), so a reused code never shows last week's sermon and reads
    "Not started yet" between services. One phone at a time per church code.
  - ≡ menu (`src/components/MenuSheet.tsx`): Mic/TAB source, Distance Boost slider, Stage voices, Face-to-face, Speaker mixes
    English (Chirp languages), Reading/Review, text size, original text, Full-screen text, Look up a
    verse, Clear captions (now asks first), live sharing (Phones QR / Screen / TV / Take-Home Companion),
    Quick Start, Advanced settings.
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
  gate) or lower it (sustained clipping). The capture taps post-pre-amp (then the safety limiter), so
  Distance Boost really does lift a quiet/distant speaker into transcription. On Auto Boost the coach
  only speaks up when Auto is already at maximum.
- Session recovery (`src/services/sessionRecovery.ts`) offers a one-tap "Resume previous session?"
  after a crash/reload. It validates the snapshot's languages against the current build and drops
  any that reference a removed/unsupported language, so it can never resume into a dead code.
- Dialect codes verified against Google's supported-language list: the 5 unsupported Philippine
  regional languages were removed; the remaining 15 + Cebuano are all confirmed `chirp_2`.
- **Live Cebuano field test (2026-12-14, Abner):** translation WORKED — accuracy acceptable, no more
  garble after the confidence-floor + book-name-bias + verse-substitution fixes. The remaining issue
  was a **~4-5s caption delay** (the Chirp batch-REST pipeline buffering a chunk before it can send).
  Addressed 2026-12-15 by shortening the online-Chirp chunk window to 1.8s/4.0s (see feature note
  below). Re-test to confirm the delay is acceptable now.
- **Still not proven by a real test:** real-speech accuracy of the other 14 dialects; offline-pack
  quality; battery/heat over a full service.
- `scripts/run-golden-benchmark.ts` (`npm run test:benchmark`) is a **placeholder** scaffold: it
  feeds ground truth back in, so it does not measure real recognition and is intentionally NOT a CI
  gate. Real accuracy needs a live field test. See the header comment in that file.
- Test guides: `OFFLINE_FIELD_TEST.md` (offline check), `SUNDAY_OPERATOR_CHECKLIST.md`
  (run-the-phone checklist) and `SENIOR_TEST_GUIDE.md` (watch older visitors use the QR page).
- **iPhone app — planned, DEFERRED (decided 2026-12-18; the APK is the focus).** Don't start until
  asked. Meanwhile iPhone users can use the website in Safari (Share → Add to Home Screen), screen on.
  When picked up:
  1. Install Xcode on the company MacBook (only Command Line Tools there now), then
     `npx cap add ios` (Capacitor supports iOS; there is no `ios/` folder yet).
  2. Add the iPhone microphone permission text (`NSMicrophoneUsageDescription`) and
     **keep-screen-on**, the same approach as Android (`src/utils/screenWakeLock.ts`).
  3. Hide the Android-only "new APK available" banner on iPhone (TestFlight handles updates).
  4. Testing: free Apple ID + Xcode installs on a plugged-in iPhone (expires after 7 days, max 3
     devices). Team testing = **TestFlight**, which needs the Apple Developer Program ($99/yr),
     enrolled as an **organization** so the company is the developer (needs a free D-U-N-S number;
     approval can take days to weeks, so apply early). First external TestFlight build gets a short
     Apple review (~1 day); each build lasts 90 days.
  5. Risk to test on a real iPhone: the offline Whisper/NLLB models may hit iPhone WebView memory limits.
  - **Screen-off / background listening is a separate later project for BOTH platforms.** The APK
    doesn't have it either: it only keeps the screen awake (no foreground service in
    `AndroidManifest.xml`), so pressing the power button or switching apps likely stops the mic and
    earphone voice. Real support = Android foreground service with a "listening" notification + iOS
    background audio mode, and possibly native audio code; needs a full-service battery test.

### Paid API protection (2026-12-19)

Every route that costs money (`translate`, `neural-tts`, `deepgram-token`, `deepgram-transcribe`,
`gemini-translate`, `summarize-service`, `chirp-transcribe`, plus `crash-report`) starts with
`guard()` from `api/_guard.ts` (underscore = not deployed as a route). Three layers, all **fail-open**
so a storage hiccup never stops a service:
1. **Origin check** — CORS now echoes only our origins (was `*`): the live site, Vercel previews
   (`sanctuary-voice*.vercel.app`), the Android app `https://localhost`, iOS `capacitor://localhost`,
   local dev, and `ALLOWED_ORIGINS`. Other websites get 403 before any provider is called. Requests
   with no Origin (e.g. `<audio>` loading TTS) are allowed — the rate limits cover scripts.
2. **Per-IP per-minute limit** in instance memory (free). Generous (translate/TTS 1200/min) because a
   whole church on one Wi-Fi shares one public IP.
3. **Daily ceiling per route across everyone** (the bill cap: translate/TTS 100k, Gemini/Deepgram
   REST 20k, Chirp 30k, Deepgram tokens 3k, summaries 1k), counted in Upstash in batches of 20
   (`rl:day:<route>:<date>`), ~1 storage call per 20 requests. 429 + `Retry-After` when hit.
Tune with the env vars above. Still do the provider-side caps too (Google API quotas, DeepL cost
control, Deepgram/Google budget alerts).

**Relay storage usage:** each visitor poll (every 1.5 s) used ~7 Upstash commands → ~25k per visitor
per 90-min service, so 20–30 visitors would exhaust the Upstash **free plan (500k commands/month)** in
one Sunday. Fixed: `cachedReads()` in `api/caption-relay.ts` shares one read per session per second per
instance (in-flight reads shared too; welcome card cached 30 s; a write on that instance clears it),
and phones check in for the listener count every 20 s (`LISTENER_CHECK_IN_MS`) instead of every poll.
Still: watch the Upstash usage graph after the first big service; if it nears 500k/month, switch the
database to **pay-as-you-go** (cents per service) with a budget cap.

### Key-leak incident recovery — Chirp ✅ FIXED, Gemini ⏳ pending billing (updated 2026-12-09)

Background: on 2026-12-07 the Google Cloud project behind Chirp **and** Gemini was **suspended**
after a service-account credential/API key was published publicly and harvested (the leak was
outside this repo — git history, the live bundle, and the APK workflow were all verified clean, but
the keys are compromised regardless). Live error was `invalid_grant — account not found`.

**Current status (2026-12-09):**
- ✅ **Chirp RESTORED.** A fresh Google Cloud project `sanctuary-voice-chirp` was created (Speech-to-Text
  enabled, new service account), and its JSON key set as `GOOGLE_CHIRP_SERVICE_ACCOUNT_KEY` in Vercel.
  Verified live: a smoke POST to `/api/chirp-transcribe` mints the Google token and reaches Chirp 2
  (rejects only dummy audio) — no more `invalid_grant`. Cebuano + the 15 dialects work again.
- ⏳ **Gemini key valid but out of credits.** A new `GEMINI_API_KEY` was pasted into Vercel; it
  authenticates and reaches Gemini, but `/api/summarize-service` returns `402 — prepayment credits
  depleted`. So the **AI Service Companion summary** falls back to extractive highlights (harmless)
  until billing/credits are added to that Gemini project (or the key is reissued under a project with
  free-tier quota). This is the only remaining open item from the incident. **Fix path:** set up a
  dedicated **company Gmail** + a **$10 billing buffer** on a fresh Gemini project — see the
  "MVP provider setup" section below. No code change; the AI summary turns on once the billed key is
  in Vercel.
- The operator access code (`CHIRP_OPERATOR_ACCESS_CODE`) was re-set in Vercel and still gates Chirp.

**Known limitation — no spoken audio when the target is Cebuano (captions are fine):** TTS runs
through Google Translate TTS (`api/neural-tts.ts`, `translate_tts`) with browser voices as a backup.
Neither has a **Cebuano (`ceb`) voice**, so when Cebuano is the translation target the earphone audio
is **silent** (verified in a live two-way test 2026-12-11). The Cebuano *caption text* is correct both
directions — only the spoken playback is missing. Other Chirp-only dialects without a Translate-TTS
voice have the same gap. **Decision (2026-12-11): leave it silent for now** and revisit using **Gemini
multilingual TTS** (`playGeminiStudioVoice` in `src/services/earphoneSpeechEngine.ts`, already wired for
the `gemini-studio` engine) once the company Gemini billing is live — Cebuano quality there is unproven.
Interim alternatives if silence is a problem: a nearest-voice fallback (speak Cebuano text with the
Filipino/Tagalog `tl` voice — approximate but intelligible) or a "captions-only for Cebuano" UI label.

**Still worth doing (USER-SIDE):** rotate `DEEPGRAM_API_KEY` / `DEEPL_API_KEY` if they lived in any
exposed place; check the OLD suspended project's billing for fraud; set budget alerts on the new
projects; submit Google's appeal for the suspended project. Keys stay server-side only (Vercel
`process.env`, `api/*`); the `VITE_*` client fallbacks were already removed (commit `2c22c25`).

### MVP provider setup — move all paid providers under the company (plan, 2026-12-10)

Sanctuary Voice is being released as the company's MVP, so all paid cloud providers should be owned
and billed by the **company**, not a personal Gmail. Decision: go **paid** (not free tiers) for
privacy — on paid tiers Google/DeepL/Deepgram contractually do **not** train on our data, which
matters because what we send is live sermon content. (Free tiers, e.g. Gemini free or OpenRouter
`:free` models, may log/train on prompts.) Note: "going paid" is **not** an upfront purchase — the
APIs are pay-as-you-go per token/usage, billed monthly; a sermon summary is a few thousand tokens,
so Gemini Flash costs roughly cents per service.

**No code change needed** — `api/summarize-service.ts` already calls the Gemini API with
`GEMINI_API_KEY`. The work is operational (user-side):

Gemini (the immediate blocker — AI Companion summary):
1. Use a **company-owned** Google account — NOT a developer's personal Gmail. Google Workspace is
   **optional** (it only adds company-domain ownership + IT recovery, ~$6/user/mo); the practical MVP
   path is one **dedicated shared company Gmail** (e.g. `sanctuaryvoice.ops@gmail.com`) whose
   password/2FA-recovery the company holds in a shared password manager. Either way the point is the
   same: the *company* owns the provider stack, not an individual who could leave. (Workspace is
   worth revisiting later when the company formalizes.)
2. Create a fresh project (e.g. `sanctuary-voice-prod`) — not the old suspended one.
3. Attach the **company billing account** to it, funded with a small **$10 buffer** to start
   (summaries cost ~cents each, so $10 lasts a long time).
4. Enable the **Generative Language API** (Gemini).
5. Create a **restricted** API key (restrict to the Generative Language API), set it as
   `GEMINI_API_KEY` in Vercel, redeploy. Then the Companion shows the real "AI summary" badge
   instead of the extractive fallback.
6. Set a **budget + email alerts** (e.g. $10 / $25) — required discipline after the Dec-7 leak.

Everything else, same principle — put under company ownership + billing with budgets and key
rotation: **Chirp** (`sanctuary-voice-chirp` → ideally a company `sanctuary-voice-prod` project),
**Deepgram** (`DEEPGRAM_API_KEY`), **DeepL** (`DEEPL_API_KEY`). Keys stay server-side only (Vercel
`process.env`, never the client bundle).

Later/at scale (not now): **Vertex AI** for Gemini — enterprise data-governance, regional controls,
service-account auth (like Chirp). Only worth it if a client demands enterprise data terms.

### New features shipped to main (green in tests/build; not yet proven on a live Cebuano service)

- **Chirp biased toward Bible book names** — `buildAdaptationPhrases` in `api/chirp-transcribe.ts` now
  seeds all 66 books in the spoken forms Filipino/Visayan preachers use (English + Spanish/Cebuano:
  Jeremias, Juan, Mateo, Salmo, Buhat, Pinadayag, ...), for every Chirp language. Operator glossary
  leads the list so it's never crowded out; phrase cap raised 100→300. Fixes the field-test failure
  where "Jeremias 29:11" and the quoted verse came back as garble.
- **Path-aware chunk window (Cebuano latency)** — `churchAudioEngine.ts` now buffers the online
  Chirp path in a shorter 1.8s-4.0s window (was 2.2s-6.0s), shaving up to ~2s off the Cebuano caption
  delay a live test flagged. Offline Whisper (wants longer context) and the Deepgram REST fallback
  keep 2.2s-6.0s. The ~0.6s forced-cut overlap still protects a word split across the cut. Tradeoff:
  more/shorter Chirp chunks = a few more API calls; accuracy held in testing so the latency win wins.
- **Scripture verse substitution** — when a verse reference is detected, the app fetches the canonical
  verse in the listener's language and attaches it to that segment (`scriptureVerse` on
  `TranslationSegment`), shown as a labeled 📖 block (`src/components/ScriptureVerseBlock.tsx`) and read
  by tap-to-speak, instead of trusting a machine re-translation of the quoted words. Non-destructive:
  the recognized Cebuano + machine translation are kept and still render; only attaches when a real
  verse resolves. `openScriptureRef` was refactored onto a shared, in-flight-de-duped cache loader
  (`loadScriptureVerse`). KNOWN GAP: the *automatic* earphone TTS at first appearance still speaks the
  machine translation (the verse resolves a beat later, async); tap-to-speak and the on-screen block use
  the official verse. Making auto-TTS wait for the verse is a follow-up (must not let a misdetection
  drop real commentary).

- **Cebuano+English code-switching for Chirp** — a "Speaker mixes in English" toggle (shown only for
  Chirp-only source languages) sends a `languageCodes` array (e.g. `['ceb-PH','en-US']`) so Chirp
  recognizes both at once, matching a pastor reading projected English verses mid-Cebuano. Server
  validates/caps the array and falls back to single-language if a region/model rejects it. See
  `src/utils/chirpLanguageCodes.ts`, `api/chirp-transcribe.ts`, `src/services/googleChirpTranslator.ts`.
  Chirp auth is restored (see above), so this is ready for a real recording test.
- **AI Service Companion highlights** — `api/summarize-service.ts` (Gemini) writes 3–6 grounded
  bullet highlights in the listener's language (shown with an "AI summary" badge); the prompt forbids
  fabrication. Falls back to the existing extractive highlights when offline / no key / any error, so
  it never breaks. See `src/services/companionSummary.ts`, `src/components/ServiceCompanionModal.tsx`.
  (Its AI path needs Gemini billing credits — pending, see above — so it shows extractive highlights
  for now.)

### Offline for missions — models, licensing, pre-trip checklist

The on-device offline stack (`src/services/offlineEdgeTranslator.ts` + the Whisper engine in
`src/services/churchAudioEngine.ts`) is the right tool for missionaries with no internet, and both
models are **free to download and run** (no API fees, ever, once the packs are on the phone):

- **Whisper** (speech-to-text, `Xenova/whisper-tiny` ~40MB default, `Xenova/whisper-small` ~250MB for
  Filipino/Visayan) — **MIT license, commercial-safe.**
- **NLLB-200** (translation, `Xenova/nllb-200-distilled-600M`) — best offline coverage for Cebuano +
  the regional dialects.

**NLLB licensing — the nuance that matters (commercial vs. missionary):**
- NLLB is **CC-BY-NC** = free and **permitted for *non-commercial* use**. Genuine missionary /
  ministry use (a free tool, given away, not sold, no commercial advantage) **is** that non-commercial
  use, so NLLB is fully fine there — keep it.
- The license **only** becomes a problem for a **monetized company release** of the app. That decision
  is legal/commercial and belongs to the company, not a code change. If the paid MVP must avoid CC-BY-NC,
  the candidates researched: **Opus-MT** (CC-BY, commercial-OK, but **no Cebuano** offline model),
  **MADLAD-400** (Apache, broad coverage, but ~12GB — too big for a phone), **SeamlessM4T** (also
  CC-BY-NC). There is no drop-in that is commercial + phone-small + covers Cebuano today. Do NOT swap
  the offline translator until the company makes that call.

**Quality caveat:** offline works well for major source languages (English, Spanish, Tagalog) but is
**weak for Cebuano/dialects** — Whisper has no strong Cebuano model and there is no good offline Cebuano
STT anywhere. For Cebuano/dialects the cloud (Chirp) is far better; missionaries in those areas want at
least intermittent internet. A higher-quality (larger) option if storage allows: `nllb-200-distilled-1.3B`.

Pre-trip steps for the team are in **`OFFLINE_FOR_MISSIONS.md`**.

### Operational to-dos (not code)

- The GitHub Action rebuilds `sanctuaryvoicetest.apk` on every push to main and **uploads it to the
  team's Google Drive link automatically** (step "Update APK on Google Drive",
  `scripts/upload-apk-gdrive.mjs`, secret `GDRIVE_SERVICE_ACCOUNT_JSON` — set only in the Logeo-bom repo,
  so the jasonvelasquez1410 run skips it). No manual upload needed; the link stays the same:
  https://drive.google.com/file/d/1CPzHdADtWXE0jTyxwQAvfAjoF5taozgZ/view?usp=drive_link
  Latest build: `156852f` (2026-12-21) — new since `e99c9b4`: Tagalog back on Deepgram **Nova-3** (live
  captions + Pastor-only filter, no operator code; needs a live Tagalog test), mode labels renamed
  (Listen & Translate / Church / Event Operator) with the mode shown next to ≡, Broadcast menu only in
  Operator mode, listener Text/Audio/Both toggle + dialect hint, Send Diagnostic Report in Settings,
  Norwegian fixed for DeepL, simpler Church-mode empty screen, Church Clear button + song search, and
  paid-API protection (own-origin CORS + rate limits). If the Drive step fails, the APK is still in the
  run's Artifacts — upload it via Drive → Manage versions to keep the link.
  **Install tip:** all builds since `e99c9b4` share one signing key (SHA-256 `5f33b1f9…`) and install over
  each other; phones with an older build must uninstall once.
- Verify two-way conversation mode and Cast-to-TV (`?tv=<id>` link) on real hardware / a smart TV.
