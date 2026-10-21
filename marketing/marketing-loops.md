# Marketing loops for Sahada

Two kinds: the **growth loops inside the product** (how users bring users) and the **operating loops** the founder (or Claude, on a schedule) runs. Start only loop A at launch; add the next when A has run 4 weeks and someone acts on it.

## Product growth loops (already built, need the domain)

1. **Share-link loop:** captain creates a match → "Davet et" (WhatsApp, "N yer kaldı") → friends open the link → install → join → some become captains. *Blocked: links point to sahada.app (another company). Fix the domain and app links first.*
2. **Crew loop:** match played → "Haftaya aynı saat?" + save crew → the same 10 return weekly → empty seats appear on Keşfet for strangers → strangers join the crew.
3. **Card loop:** ratings move the card → "card moved" push → player opens the app, sees nearby matches → plays again. Add later: share the card to Stories (2 days of work, in the todo).
4. **Kupa loop:** a weekend cup → crews form to enter → content (videos, winners) → next cup's sign-ups.

## Operating loops

### A. Weekly city health (start at launch)
| Part | Spec |
|---|---|
| Check cadence | Monday 09:00 (Istanbul) |
| Acts when | Always writes the report; flags a city when open matches on any weeknight < 3 or 14-day return < 40% |
| Purpose | Keep each city above the density line before spending on ads |
| Skills | analytics, churn-prevention |
| Body | Read-only SQL on hosted (metrics in analytics.md): matches created/filled/played per city per weeknight, new players, first match within 7 days, no-show rate, 14-day return. Compare with last week |
| Self-check | Exclude test numbers (905550000101..105) and the founder's own matches; under 10 matches a week, report counts only, no rates |
| State | `marketing/weekly/<YYYY-WW>.md`; skip if this week's file exists |
| Stop | Halt on query error; never writes to the DB |
| Output | The weekly file + one line in chat: "Malatya 11 maç (+3), Samsun 4 (−1); Samsun ads pause önerisi" |

### B. Tonight's empty matches (daily, from launch)
| Part | Spec |
|---|---|
| Check | Daily 16:00 |
| Acts when | A public match starts in the next 6 h and is under its minimum |
| Body | List those matches; draft one Instagram Story per city ("Bu akşam 21:00 Kuzey Park'ta 3 yer var") |
| Human checkpoint | Founder approves every post (rule: show each post before publishing) |
| State | Match ids already promoted; never promote the same match twice |
| Stop | Disable when > 70% of matches fill without help for 2 weeks |

### C. Ad fatigue (only while ads run)
Every 3 days: frequency > 3 or cost per install up 30% vs. the first 3 days → draft a new hook from `ad-creative.md`; never changes budget itself. Stop when ads stop.

### D. Store reviews (after launch)
Daily: new App Store / Play reviews → draft a Turkish reply signed by the founder within 24 h (aso-audit.md ratings plan); founder posts. Stop after day 90, then weekly.

## Not looping

Competitor watch (monthly by hand is enough for Altıpas), SEO loops (no site yet), outbound (no B2B sales).
