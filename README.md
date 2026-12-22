# Damasyr FAST
A separate, offline-capable course for everyday urban Damascene Syrian Arabic, adapted from the user's MoSA FAST app.

## Complete course
All 64 chapters are available. They contain 3,328 original English dialogue and supplemental sentences across 548 sublessons, 5,379 mapped vocabulary entries (including overlapping standard/extended collections), and 24 concise dialect grammar units. The MSA comparison preserves the original source text. See [course progress](COURSE-PROGRESS.md) for the full chapter list.

Use the lesson gear to enable or disable the sentence widgets. MSA and notes are opt-in per sentence; vocabulary cards have separate optional widgets. English recordings are reused by reference from MoSA FAST for all 3,328 sentences; bilingual playback becomes available as Syrian Arabic recordings are added. This requires internet for the linked English recordings.

### Conventions
Written ق is retained even when spoken as ʾ; final grammatical case endings are not added. Transliteration reflects intended colloquial speech, with a few register-dependent variants. The course targets urban Damascus, not every Syrian or Levantine variety. The translations and grammar are provisional and pending native-speaker review.

### Run
Serve this directory as a static website, for example with `python -m http.server 8000`. Open the site at the server root. The separate localStorage keys and independently scoped service worker keep MoSA FAST progress and caches untouched. GitHub Pages can serve the main branch from its root; no build step or API credentials are required.

## Chapter 1 Arabic audio
Run **Generate Damasyr FAST ElevenLabs audio** in GitHub Actions with scope `arabic-unit-1`. The workflow verifies the voice IDs stored in repository secrets `NOUR_KEY` (Me), `HADI_N_KEY` (male partner and supplemental narration), and `GHAIDA_KEY` (female, reserved for later chapters), using `ELEVENLABS_DAMASYR_KEY` for API authentication. All four secrets must exist in Damasyr_FAST. Use `verify` for a no-generation voice check. Chapter 1 only: 56 clips, approximately 3,206 Arabic input characters, skipping validated recordings on reruns. No English or vocabulary requests are made. The existing English audio files are linked, not copied or regenerated.
