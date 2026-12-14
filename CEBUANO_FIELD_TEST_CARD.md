# Cebuano Field-Test Card — Sanctuary Voice

A one-page card for the operator during a live Cebuano service. Goal: confirm the new fixes work
and **capture the misses as data** so we can tune the app. Keep this open on a second phone or print it.

---

## 1. Before the service — device setup

• **Uninstall the old app first**, then install the latest APK (debug-signature mismatch otherwise).
• **Enter the Chirp operator access code** when prompted (the Cebuano path needs it — if it's missing,
  dialects won't transcribe).
• **Charge the phone + bring a power bank** (dialect recognition works the processor harder).
• Confirm the phone shows **Cloud Mode** (not Offline) before you start — Cebuano is cloud-only.

---

## 2. Exact settings for the test

• **Source language:** Cebuano / Bisaya
• **Target language:** English
• **Show Original:** ON  *(so you can compare what it heard vs. what it translated)*
• **"Speaker mixes in English":** ON  *(pastors read projected English verses mid-Cebuano)*
• Earphone voice: ON if you want to check spoken audio *(note: into-Cebuano audio is silent by design)*

---

## 3. What we're checking (the new fixes)

• **Bible book names** — when the pastor cites a verse (e.g. "Jeremias 29:11"), does the reference get
  recognized correctly now, instead of garble?
• **📖 Official verse block** — when a reference is detected, does a labeled verse box appear with the
  correct verse in English? Does tapping a line speak the real verse?
• **Confidence floor** — are the captions trustworthy, or is there still fluent-but-wrong nonsense
  (the old "triceratops" / "Saan ka nag order" problem)?
• **Long sentences** — when the pastor speaks a long Cebuano sentence, how much gets caught?

---

## 4. Capture sheet — write down the misses

For each noticeable miss, jot one line. This is the most valuable thing you can bring back.

```
TIME   | SAID (Cebuano)            | APP HEARD (original)      | APP SHOWED (English)     | NOTES
-------|---------------------------|---------------------------|--------------------------|---------------------
0:03   | "Jeremias 29:11"          |                           |                          | verse block appear? Y/N
0:11   |                           |                           |                          |
       |                           |                           |                          |
       |                           |                           |                          |
```

• Use the **🚩 Flag button** on a segment to flag a mis-heard word live — it feeds the church glossary.
• Note any **delay** that felt too long (Cebuano runs ~3s behind; flag anything worse).
• Note whether **captions kept up** or fell behind during fast/long speech.

---

## 5. After the service — report back

Bring back:
• The capture sheet (even a few "said X → showed Y" lines are gold).
• Did the 📖 verse block appear for citations, with the right verse? (Y/N + examples)
• Overall: usable for a real congregation yet, or what's the #1 thing that broke?

*These answers decide the next fix: auto-TTS verse, long-sentence handling, or code-switching polish.*
