# Reel 12 — breathing foley: MISSING REAL RECORDINGS

The breaths in `../breath.wav` are **synthetic placeholders** (filtered noise shaped like a nasal inhale and a
breathy "haaa"). They are **not** human recordings. No licensed human breathing recordings exist in this project.

Needed (studio, close mic, no room echo, no gasp, no wind noise; male or neutral voice):

| file | what | length |
|---|---|---|
| `breath-in1.wav` | slow, calm nasal inhale | 1.5–2.0 s |
| `breath-in2.wav` | short nasal "top-up" inhale | 0.5–0.8 s |
| `breath-out.wav` | soft open-mouth exhale "haaa", natural fade | 4–6 s |

Drop them in this folder (WAV, 16-bit PCM) and run:

    python3 scripts/build-sound-reel12.py public/audio/reel-12/breath.wav

Each recording is placed at the start of its phase in all 3 rounds (3 s, 12 s, 21 s) and replaces the synthetic one.
