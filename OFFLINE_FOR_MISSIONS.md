# Offline for Missions — Pre-Trip Checklist

For missionaries heading to places with **no internet** (or weak/intermittent signal). Sanctuary
Voice can run fully offline on the phone, but **only after you download the language packs ahead of
time, on good WiFi.** Do this before you leave.

---

## ✅ Before you leave (on WiFi)

• **Install the latest app** on the phone that will be used in the field.

• **Open the app and let it reach "Cloud Mode"** once (so it has fetched everything it needs).

• **Download the offline packs for each source language you'll need** (the language the *speaker*
  uses) from the **Offline Ready** panel. Each pack = a Whisper voice model + an NLLB translation
  model.

• **Budget storage:** roughly **250–500 MB per language** on the phone. Make sure there's free space.

• **Test it offline before the trip:** turn on **Airplane Mode**, then run the app and speak a few
  sentences. Confirm captions appear with no internet. The badge should read **Offline Mode** —
  that's normal, not an error.

• **Charge + bring a power bank.** Offline speech recognition works the phone's processor harder, so
  battery drains faster than normal use.

---

## 🌍 What to expect per language (set expectations with the team)

• **Major languages (English, Spanish, Tagalog): good offline.** Captions and translation are
  reliable without internet.

• **Cebuano / regional dialects: weak offline.** There is no strong offline model for these yet, so
  recognition will miss words and make mistakes. If at all possible, get **at least occasional
  internet** for Cebuano/dialect services — the cloud engine (Chirp) is far more accurate.

• **Spoken audio into Cebuano is silent** (captions still show) — a known gap until the Gemini voice
  is set up. Plan to **read the captions** for Cebuano rather than rely on earphone audio.

---

## 💡 In the field

• **Offline Mode is the normal state out there** — the app runs on-device and needs no signal.

• If a little internet is available, the app **automatically switches back to Cloud Mode** for better
  accuracy, then back to Offline when the signal drops. No buttons needed.

• **Write down misses** ("the preacher said X → the app showed Y") so we can improve the packs later.

---

## 💵 Cost

• **The offline models are free** — no fees, no subscription, no per-use cost. Once downloaded, they
  run forever on the phone with no internet and no billing.

• (The paid cloud providers only cost money *when online* and using the cloud engine.)

---

*Full technical notes and the license details are in `CLAUDE.md` → "Offline for missions".*
