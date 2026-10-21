# Onboarding audit: first open to first match

**Activation (aha):** a new player checks in at their first match within 7 days. Leading step: joins a match in the first session.
**Model:** free marketplace; product-first fits (B2C, mobile).

## Current path (screens before value)

1 Intro (4 slides, skippable) → 2 Welcome → 3 Phone → 4 Code → 5 Profile setup (name, surname, birth year, city, positions, level, gender, pitch-owner question) → 6 Card tuning ("Kartını ayarla", skippable) → 7 Permissions (location, notifications) → 8 Keşfet.

Value (seeing matches near me) arrives on screen 8. Benchmarks in the skill: 40 to 60% of mobile users abandon after one session; most of the drop is before value.

## Findings → recommendations

| # | Finding | Impact | Recommendation | Priority |
|---|---|---|---|---|
| 1 | The player sees no match before giving a phone number, name and birth year | High: the "is there anything here?" question goes unanswered for 7 screens | **Show the city's matches before sign-in**: a read-only Keşfet (list + map, no names) from the welcome screen; sign-in asked at "Maça katıl". Needs a public, limited `list_matches` (anon role) | High (build after launch week 1 data) |
| 2 | Card tuning sits between profile and value | Medium: an extra decision before the first match | Move "Kartını ayarla" to after the first match ("Kartın hazır; istersen ayarla"); default to the level-based card | Medium |
| 3 | Location permission asked on a separate screen | Medium: denial means a city-wide list, not near me | Ask location in context: on Keşfet's first open, with "Yakınındaki maçları göstermek için" on the system prompt (already the Info.plist text); keep notifications for after the first join ("Maçtan önce hatırlatalım mı?") | Medium |
| 4 | Intro has 4 slides | Low (skippable) | Cut to 2: "Şehrindeki maçları gör" + "Gelen belli, gelmeyen belli" | Low |
| 5 | Empty city (no open matches) is the biggest risk | High | Empty Keşfet already invites "Maç kur" (FirstMatchCard). Add: "Bu hafta [şehir]'de [N] oyuncu maç arıyor" when known, and a WhatsApp channel link | High |
| 6 | Pitch-owner question in the player flow | Low | Fine as Hayır/Evet with Hayır preselected (current) | Done |

## First-session flow (target)

```
Ad / link → Keşfet (city matches, no sign-in) → tap a match → "Maça katıl" → phone + code → name, birth year, position (one screen) → seat taken → "Bildirimleri aç, maçtan önce hatırlatalım" → done
```
Time target: under 2 minutes from install to a seat.

## After the first session (push + in-app; copy in `founder/email-sequence.md`)

| When | If | Message |
|---|---|---|
| Day 0 | Signed up, no match | In-app card on Keşfet: "Yakınında [N] maç açık" |
| Day 1, 18:30 | No match | Push: a specific match 1 to 3 short within 10 km |
| Day 3 | No match | In-app: the card explained |
| Day 5 | No match, city has 5+ played this week | Push: "Bu hafta [şehir]'de [N] maç oynandı" |
| Day 7 | No match | In-app: "Maç bulamadın mı?" + Maç kur + feedback |
| Day after first match | Played | Push: rate teammates → card moves → crew / repeat |

## Metrics

Install → sign-in → profile done → first join (session 1) → first check-in (day 7) → second match (day 14). Track each step weekly per city and per source ("Bizi nereden duydun?"); the biggest drop gets the next change.

## Experiments (after 200 sign-ups per arm)

1. Browse-before-sign-in vs current (activation within 7 days).
2. Card step before vs after the first match.
3. Day-1 push at 18:30 vs 12:00.
