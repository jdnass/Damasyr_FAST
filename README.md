# Damasyr FAST
A separate, offline-capable course for everyday urban Damascene Syrian Arabic, adapted from the user's MoSA FAST app.

## Course expansion
23 of 64 chapters are available (original chapters 1–7, 17–20, 33–38, and 49–54). They contain 1,264 original English dialogue and supplemental sentences, 2,092 mapped vocabulary entries (including overlapping standard/extended collections), and 24 concise dialect grammar units. The MSA comparison preserves the original source text. The remaining chapters are not yet included. See [course progress](COURSE-PROGRESS.md) for the full chapter list.

Use the lesson gear to enable or disable the sentence widgets. MSA and notes are opt-in per sentence; vocabulary cards have separate optional widgets. Audio is intentionally unavailable pending the audio phase.

### Conventions
Written ق is retained even when spoken as ʾ; final grammatical case endings are not added. Transliteration reflects intended colloquial speech, with a few register-dependent variants. The course targets urban Damascus, not every Syrian or Levantine variety. The translations and grammar are provisional and pending native-speaker review.

### Run
Serve this directory as a static website, for example with `python -m http.server 8000`. Open the site at the server root. The separate localStorage keys and independently scoped service worker keep MoSA FAST progress and caches untouched. GitHub Pages can serve the main branch from its root; no build step or API credentials are required.
