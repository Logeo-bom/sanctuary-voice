# Sunday Operator Checklist

One page for whoever runs Sanctuary Voice on the phone during a service. Follow it top to bottom.
Keep it simple: if something looks wrong, the two fixes that solve almost everything are **restart
the app** and **switch to Offline Mode** (see Troubleshooting).

---

## The day before (with Wi-Fi)

- [ ] Open the app. Confirm the badge at the top says **Cloud Mode**.
- [ ] **Settings → Chirp access code**: enter the operator code and tick **Remember on this device**,
      so the phone will not ask again mid-service. It should then show **Saved on this device**.
- [ ] **Settings → Offline Ready**: pick the right **Mission pack** (e.g. Philippines – Cebuano /
      Bisaya) and who is speaking, then tap **Download pack** (or **Use & download**). Wait until
      both files show **Downloaded**. This is the backup if the internet drops.
- [ ] Charge the phone to 100%. Bring a charger or power bank for the service.

## 15 minutes before the service

- [ ] Put the phone in **airplane mode for 20 seconds**, confirm the badge turns to **Offline Mode**
      and captions still appear when you tap the mic, then turn airplane mode off and wait for
      **Cloud Mode** to return. This proves the offline backup is ready.
- [ ] Set **Speaker 1** language to what the preacher speaks (e.g. Cebuano / Bisaya).
- [ ] Set **Translate To (My Earphones)** to the language the audience needs.
- [ ] Turn **Do Not Disturb on** so calls and notifications don't interrupt.
- [ ] Place the phone where it clearly hears the PA — near a speaker or with a stable mic feed.
      A quiet or muffled signal is the #1 cause of bad captions.

## Starting captions

- [ ] Tap the **microphone** to start. Watch for the green voice indicator and a dB reading.
- [ ] For the audience's phones: open **Share → Share QR** and let people scan it. They read
      captions in their own browser, no install, no code needed.
- [ ] For the projector / livestream: use **Share → Broadcast Overlay** as an OBS/ProPresenter
      browser source.
- [ ] If the code card appears above the controls, type the code once. Captions keep running while
      it's open.

## During the service

- [ ] Glance at the badge now and then. If it shows **Offline Mode**, that's fine — the app switched
      by itself and captions continue on-device. It returns to **Cloud Mode** on its own when the
      internet is back.
- [ ] Watch the phone temperature and battery. Plug in if it drops fast or gets hot.

## After the service

- [ ] Tap **Stop**.
- [ ] If anything went wrong, note the time and check **Settings → Diagnostics & Crash Log**, then
      send the details to the tech team.
- [ ] If the phone will be handed to someone else, **Settings → Chirp access code → Forget code**.

---

## Troubleshooting (quick fixes)

| Symptom | Do this |
|---|---|
| No captions at all | Check the mic is tapped on and the green indicator moves; move the phone closer to the PA. |
| Captions wrong or garbled | The audio is probably too quiet or echoey — reposition the phone nearer a clean speaker feed. |
| Keeps asking for the code | Re-enter it and tick **Remember on this device**. A wrong code is cleared and asked again. |
| Stuck "reconnecting" | Wait ~20s — the app switches to **Offline Mode** on its own and keeps captioning. |
| App frozen | Close it fully and reopen; it reopens in the correct mode. Captions resume after tapping the mic. |
| Audience can't see captions | Re-open **Share → Share QR** and have them rescan; check they're on the same event link. |

## Golden rules

1. **A translation can be wrong.** Don't rely on it alone for anything legal, medical, or
   safety-critical. Confirm names, numbers, and places separately.
2. **Offline is the safety net, not a failure.** Seeing **Offline Mode** means the backup is working.
3. **When in doubt, restart the app.** It remembers your languages and the saved code.
