# Video pipeline

What exists (Desktop/Sahada-Stories): Reels 1 to 4 (Higgsfield shots + simulator screen recordings in the iPhone frame + ElevenLabs voice + synthesized music), Stories Days 1 to 7, the App Store preview (`store/preview/`). Everything is assembled with Python (Pillow) + ffmpeg scripts per reel (`assemble.sh`, `cards*.py`, `iphone.py`), which Claude can re-run and re-cut on request.

## Decision: real footage first, AI second

AI shots (Higgsfield) were right for pre-launch: no matches existed yet. From launch, **real match footage beats AI** on TikTok and Reels, is cheaper, and doesn't need an AI label. Keep AI for ad hooks and scenes you can't film (a lonely newcomer at a fence).

| Video type | Source | Tool | Cadence |
|---|---|---|---|
| Match clips (goals, saves, celebrations) | Phones at Sahada matches, players' own clips (consent) | CapCut for captions; Claude's ffmpeg scripts for branded end cards | 4 to 5 a week |
| App how-to (15 s) | Simulator screen recordings (Maestro-driven, repeatable) | The existing reel scripts | 1 a week; re-record when the UI changes |
| Ads | Best organic clips + Reel 4/2/3 | `marketing/ad-creative.md` | Refresh every 2 to 3 weeks |
| Cup series | Filmed at Sahada Kupası | CapCut + end card | Per cup |
| Founder voice | Founder on the phone: "Bu hafta Malatya'da ne oldu" | No editing, captions only | Weekly, Stories |

## Repeatable app recordings (already set up)

Simulator + Maestro flow + `xcrun simctl io recordVideo`, local demo data with fixed evening times, then the reel scripts put the recording into the iPhone frame with captions. To refresh after a UI change: re-run the Maestro demo flow, then `assemble.sh`. (Lesson from 20 Oct: the card recording still showed removed links; check every recording against the current app before reuse.)

## Production rules

- 9:16, 15 to 30 s for Reels/TikTok; captions always (2 lines max, 3 to 5 words a line, white with black outline, key word in volt green).
- Hook in the first second: visual + spoken + on-screen text together.
- Phone footage: horizontal-locked, 1080p 30 fps, film from behind the goal and at the halfway line; never film players who didn't consent; no kids.
- AI footage: "Yapay zeka ile üretilmiştir" label where Meta/TikTok ask; never present AI people as real users.
- Voice: ElevenLabs Starter (commercial) or the founder's own voice.
- Music: own synthesized tracks (as now) or platform-licensed sounds for organic posts only.

## Next videos to make (in order)

1. "15 saniyede maça katıl" screen-record with the current app (Keşfet → join → "Kadrodasın!").
2. First real Malatya match: 20 s highlight + "Bu maç Sahada'da kuruldu" end card.
3. Captain spotlight: 20 s talking head of a real captain (consent), "Artık kimseyi aramıyorum".
4. Sahada Kupası 4-episode series.
