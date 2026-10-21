# Prospect lists (local branch)

Three lists, one per supply-side target. Built from what Sahada already has (the pitch catalog) plus manual research; no bulk scraping of Instagram or Google Maps.

## 1. Pitches: built today

`marketing/prospects/pitches.csv` (122 pitches, **git-ignored** because it holds business phone numbers; regenerate from the live DB with the query in this file's history if lost). Read-only export from the live database, 21 Oct.

| City | Hot (approved in app) | Warm (has a phone) | Cold (no phone) |
|---|---|---|---|
| Malatya | 4 | 17 | 17 (incl. 1 pending) |
| Samsun | 0 | 31 | 54 |

**Gap found:** Samsun has 85 catalog pitches, all `unverified`, and none approved. Malatya has 4 approved. Before Samsun ads, visit or call the 31 Samsun pitches with a phone and approve/verify the busiest 10. Otherwise Maç kur in Samsun shows only unverified places.

**Score rules:** Hot = already approved (ask to become a partner pitch); Warm = phone listed (call, then visit); Cold = no phone (visit in person on a route, or find it on Google Maps by hand).

**Top outreach targets (Malatya):** the 4 approved pitches first (the app already shows them as verified, so the partner ask is small), then the Warm ones in the districts with the most student housing (Battalgazi, Yeşilyurt around İnönü).

## 2. Instagram pages: exists

Malatya pages are in the 10c tab of the marketing plan doc (found 17 Oct). Samsun has none yet (todo line). Build it the same way: search "samsun öğrenci", "omü", "samsun halı saha", "atakum" on Instagram by hand; keep pages with > 5k followers, posts in the last 2 weeks, no betting ads. Target 15, keep the best 8.

## 3. Captains: field list, not desk research

Captains are found at the pitches, not online. Use each pitch visit: ask the desk "her hafta kim düzenli kiralıyor?" and note first name + weekly slot only (no phone until the captain gives it himself). Track in the same CSV folder (`captains.csv`, git-ignored). Target: 20 per city.

## Compliance

- Business phone numbers from the pitch catalog are public business contacts (OSM/Overture sources); use them for one-to-one calls only, never bulk SMS (sms.md).
- Personal data of captains (name + phone) only with their consent; delete if they say no (KVKK).
