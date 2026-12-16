# Sunday Operator Checklist

One page for whoever runs Sanctuary Voice on the phone during a service. Follow it top to bottom.
Keep it simple: most on-screen messages are the app handling things for you — check **"What the
screen might say"** below before doing anything. Only if it's truly stuck, the two fixes that solve
almost everything are **restart the app** and letting it fall back to **Offline Mode**.

---

## The day before (with Wi-Fi)

- [ ] Open the app. Confirm the badge at the top says **Cloud Mode**.
- [ ] **≡ → Advanced settings → Chirp access code**: enter the operator code and tick **Remember on this device**,
      so the phone will not ask again mid-service. It should then show **Saved on this device**.
- [ ] **≡ → Advanced settings → Offline Ready**: pick the right **Mission pack** (e.g. Philippines – Cebuano /
      Bisaya) and who is speaking, then tap **Download pack** (or **Use & download**). Wait until
      both files show **Downloaded**. This is the backup if the internet drops.
- [ ] Charge the phone to 100%. Bring a charger or power bank for the service.
- [ ] **Once only:** ≡ → **Church QR — same every week** → enter the church name → **Create church
      QR** → download / print it for the door, bulletin or screen. From then on, sharing to visitors'
      phones starts by itself every Sunday on this phone — nothing to tap.
- [ ] **Once a week (or when things change):** ≡ → **Welcome & announcements** → update the welcome
      note, service times, who to talk to and this week's announcements → **Save & show to visitors**.
      Visitors see it in their own language via "👋 I'm new here", all week long. Keep it bulletin-safe
      (it's public).

## 15 minutes before the service

- [ ] Put the phone in **airplane mode for 20 seconds**, confirm the badge turns to **Offline Mode**
      and captions still appear when you tap the mic, then turn airplane mode off and wait for
      **Cloud Mode** to return. This proves the offline backup is ready.
- [ ] **Sound source first — this matters more than any setting.** Best to worst:
      1. A cable / wireless feed from the **sound desk with only the pastor's microphone** (no band,
         no congregation, no echo).
      2. The phone **next to a church loudspeaker**, away from the crowd and the band.
      3. The phone in a pew (picks up everything around it — avoid if you can).
- [ ] Set **Pastor speaks** to the pastor's language (e.g. Cebuano / Bisaya). Cebuano and the
      regional dialects must be picked — they can't be auto-detected.
- [ ] Set **I want it in** to the language the audience needs.
- [ ] Leave **≡ → Stage voices** on **Pastor only** (the default). The app replaces the stage
      interpreter, so a human interpreter should **not** also be speaking into the same sound.
- [ ] Turn **Do Not Disturb on** so calls and notifications don't interrupt.

## 2-minute self-test (do this BEFORE people arrive — while there's still time to fix things)

- [ ] Tap the **microphone**. Say a full test sentence in the preacher's language (e.g. a Cebuano
      line). Within a second or two a caption **and** its translation should appear.
- [ ] Watch the **dB reading / green indicator** move while you speak. If it barely moves, the phone
      isn't hearing well — move it closer. **Distance Boost** starts on **Auto** (it sets the level itself); tapping it cycles
      Auto → Front Row → Pew → Back Row, and ≡ → Listening has a fine 0–24 dB slider. Boost is volume
      only — it can't fix echo, so moving closer to a PA speaker helps more.
- [ ] If a **🎙️ "too quiet"** or **🔊 "clipping"** tip appears, follow it (raise or lower Distance
      Boost) until captions come cleanly. That tip is the app coaching you to the right level.
- [ ] Open **≡ → Share to Phones**, scan it with a second phone, and confirm your test caption shows up
      there too. Then tap **Stop**. You've now proven the whole chain end to end.

## Starting captions

- [ ] Tap the **microphone** to start. Watch for the green voice indicator and a dB reading.
- [ ] For the audience's phones: open **≡ → Share to Phones** and let people scan it. Each person
      picks their own language and Text / Audio / Both, tests their earphones, and taps Start — no
      install, no code needed.
- [ ] While sharing is on, use the chips above the captions to tell everyone what's happening:
      🎵 Worship · 🙏 Prayer · 📖 Sermon · 📢 News · 🤲 Offering · 🧍 Stand · 🪑 Sit. Tap again to clear.
      Stand / Sit disappear by themselves after a minute.
- [ ] **Worship songs:** tap **🎶 Lyrics** → pick a song → **Show**, then **Next** as the band moves
      on (✕ to stop). Add songs before the service (paste lyrics, blank line between verses; add the
      church's own translation if you have one). Only show lyrics your church is licensed to display.
- [ ] For the projector / livestream: use **≡ → Send to Screen/Stream** as an OBS/ProPresenter
      browser source.
- [ ] If the code card appears above the controls, type the code once. Captions keep running while
      it's open.

## During the service

- [ ] Glance at the badge now and then. If it shows **Offline Mode**, that's fine — the app switched
      by itself and captions continue on-device. It returns to **Cloud Mode** on its own when the
      internet is back.
- [ ] Watch the phone temperature and battery. Plug in if it drops fast or gets hot.
- [ ] If a green **"Pastor only — another voice was hidden"** note appears and the captions are
      following the wrong person (e.g. the MC spoke first), tap **Not the pastor? Switch voice**.
      (Only for languages the app can separate voices in — Cebuano and the dialects are always one voice.)

## After the service

- [ ] Tap **Stop**.
- [ ] Tap **Save / Share** to keep the transcript or send it (Messenger, Viber, email). It lists every
      verse mentioned with a BibleGateway link.
- [ ] If anything went wrong, note the time and check **≡ → Advanced settings → Diagnostics & Crash Log**, then
      send the details to the tech team.
- [ ] If the phone will be handed to someone else, **≡ → Advanced settings → Chirp access code → Forget code**.

---

## What the screen might say — and what to do

Most messages are the app handling things for you. **Don't restart for the "normal" ones** — a
needless restart mid-sermon loses more than it fixes.

| Message on screen | Normal or action? | What to do |
|---|---|---|
| **Offline Mode** badge | ✅ Normal | The backup took over. Captions continue on-device; it returns to Cloud Mode on its own. |
| **Listening — waiting for speech…** | ✅ Normal | It's on, just no voice yet. If it stays, move closer or raise Distance Boost. |
| **🎙️ too quiet — raise the Distance Boost** | ⚠️ Act | Tap Distance Boost up a step (or move closer). On Auto this only appears once Auto is at maximum — then move the phone closer to a speaker. |
| **🔊 clipping / too loud — lower the Distance Boost** | ⚠️ Act | Tap Distance Boost down a step, or set it to Auto. Too loud distorts the audio and hurts accuracy. |
| **Microphone disconnected — reconnecting…** | ✅ Normal (wait) | The app is re-grabbing the mic by itself. Give it a few seconds. |
| **Microphone disconnected — tap the microphone to resume** | ⚠️ Act | Auto-reconnect didn't work. Check the mic (wireless battery/range, cable, a phone call), then tap the mic. |
| **reconnecting…** (connection) | ✅ Normal | Wait ~20s; it switches to Offline Mode on its own and keeps captioning. |
| Chirp **code card** above the controls | ⚠️ Act once | Type the operator code once. Captions keep running while it's open. |
| On an audience phone: **Reconnecting… check your phone's internet** | ✅ Their phone | That viewer's own internet dropped, not yours. Their captions resume when their signal returns. |

> The screen now **stays awake on its own** while listening — you don't need to keep tapping it.

## Troubleshooting (quick fixes)

| Symptom | Do this |
|---|---|
| No captions at all | Check the mic is tapped on and the green indicator moves; move the phone closer to the PA. |
| Captions wrong or garbled | The audio is probably too quiet or echoey — reposition the phone nearer a clean speaker feed. |
| Keeps asking for the code | Re-enter it and tick **Remember on this device**. A wrong code is cleared and asked again. |
| Stuck "reconnecting" | Wait ~20s — the app switches to **Offline Mode** on its own and keeps captioning. |
| App frozen | Close it fully and reopen; it reopens in the correct mode. Captions resume after tapping the mic. |
| Audience can't see captions | Re-open **≡ → Share to Phones** and have them rescan; check they're on the same event link. |

## Golden rules

1. **A translation can be wrong.** Don't rely on it alone for anything legal, medical, or
   safety-critical. Confirm names, numbers, and places separately.
2. **Offline is the safety net, not a failure.** Seeing **Offline Mode** means the backup is working.
3. **When in doubt, restart the app.** It remembers your languages and the saved code.
