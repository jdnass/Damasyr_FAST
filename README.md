# Damasyr FAST
A separate, offline-capable course for everyday urban Damascene Syrian Arabic, adapted from the user's MoSA FAST app.

## Pilot
Arabic Language — all six sublessons and all 56 original English sentences, 135 mapped vocabulary entries (including overlapping standard/extended collections), and 24 concise dialect grammar units. The MSA comparison is the original source text, not a new translation.

Use the lesson gear to enable or disable the sentence widgets. MSA and notes are opt-in per sentence; vocabulary cards have separate optional widgets. Audio is intentionally unavailable pending the audio phase.

### Conventions
Written ق is retained even when spoken as ʾ; final grammatical case endings are not added. Transliteration reflects intended colloquial speech, with a few register-dependent variants. The course targets urban Damascus, not every Syrian or Levantine variety. The translations and grammar are a pilot pending native-speaker review.

### Run
Serve this directory as a static website, for example with `python -m http.server 8000`. Open the site at the server root. The separate localStorage keys and independently scoped service worker keep MoSA FAST progress and caches untouched. GitHub Pages can serve the main branch from its root; no build step or API credentials are required.
