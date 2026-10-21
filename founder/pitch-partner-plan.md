<!-- /founder:mvp-scope · 2026-10-21 · input: Sahada pitch-manager side (B2B): pitches pay ~1,000 TL/month for a verified badge + highlighted map pin once Sahada brings players (3+ matches at the pitch); founding-partner deal (free 12 months, QR poster at gişe/soyunma odası); later commission per match; AI agent so managers create matches/slots by voice, XLS or a photo of their schedule. Positioning idea: "booking app for halı sahas like hotels for travellers". -->
# Pitch partners: offer, price and the owner side of the app

Saved as its own file so the launch scope in `mvp-scope.md` stays. Uses the founder's notes of 21 Oct and the four answers given the same day.

## Decisions (21 Oct)

| Question | Decision |
|---|---|
| What is Sahada to players? | **Both** (updated 21 Oct). Owners post empty hours. A player books a partner pitch's empty hour in the app like a hotel room and makes his match there, confirmed by the pitch automatically. At any other pitch (or an hour the partner didn't post) the creator agrees to call the pitch, as today. "Find a game tonight" stays the headline, because players who come alone are what fills the booked hours. |
| Pilot deal | **Founding partner: free for 12 months.** In return: a QR poster at the gişe and in the changing room, empty hours kept up to date, matches confirmed in the app. |
| Company | Opened **the week the first pitch agrees to pay**. Pilots stay free until then. |
| Owner side v1 | **Panel, then photo/XLS import, then voice**, in that order (below). |

Replaces: the 1,500 TL owner tier in `pricing-strategy.md` becomes **1,000 TL/month** (the founder's number).

## Why booking alone isn't enough

- The hotel model has been tried in Turkey. Saha Kirala took 10% per booking from 200+ pitches in 2016 ([Webrazzi](https://webrazzi.com/2016/05/06/saha-kirala-internetten-hali-saha-kiralama-isini-basarmak-istiyor/)); Sahacini started in 2011 ([Webrazzi](https://webrazzi.com/2011/03/21/sahacini-internet-hali-saha-kirala/)). Neither is a known name today.
- The reason: an owner's 20:00 to 23:00 is full by phone. A booking app sells him something he already has.
- What he can't sell is 17:00 on a Tuesday. Only players who come **alone** fill that, and that is exactly what Sahada has and the booking apps never had.
- So Sahada does both: booking for the captain who has a group, and open seats for the player who doesn't. A booked hour that is 3 players short still gets played. That is the part the 2011 and 2016 apps couldn't offer.
- Playtomic (padel) charges clubs €59 to €279 a month **plus 4%** per booking ([Book & Go comparison](https://bookandgo.app/en/compare/playtomic)), but only because payment runs through its app. A cut per match needs online payment first.

**The line for owners:** "Boş saatini Sahada'ya aç, oyuncuyu biz getirelim."

## The offer

| | Founding partner (first 3 per city) | Partner (later pitches) |
|---|---|---|
| Price | 0 TL for 12 months | 1,000 TL/month + VAT |
| When | From the first visit | Only after Sahada brought **3 played matches** in a month (check-in data proves it) |
| Gets | "Sahada Partner" badge, gold pin on the map, first place in Maç kur's pitch list in its district, matches confirm automatically (`is_partner` already does this), the owner panel, a Sahada Kupası weekend | Same |
| Gives | QR poster at the gişe and in the changing room, empty hours each week, a "Geldi" check on Sahada players | Same, minus the poster obligation |

- **"Verified" stays free for every owner.** Correct phone and photos help players trust the map. Charging for the truth would make the unpaid pitches look wrong.
- **Payback line:** one filled 17:00 hour is 1,500 to 3,500 TL for the pitch (see `pricing-strategy.md`), so 1,000 TL a month pays for itself with **one** filled empty hour.
- **Commission: not yet.** The pitch fee is cash, so Sahada can't take a cut without invoicing owners for each match, and that invites disputes. Add a 4 to 10% cut only when the pitch fee is paid in the app (iyzico, 10d).
- **The poster QR** opens the pitch's page (download prompt if the app isn't installed). It needs the final domain: one more reason to pick it this week.

## One app, two modes (21 Oct)

Owners get **"İşletme modu"**, a separate interface inside the same app, not a second app. Airbnb does the same with "Switch to hosting".

- **Why not a second app:** a second store listing, review and build for the same small group. Many owners also play. Owner sign-up already lives in this app.
- **Who sees the switch:** verified owners only, in Kartım: "İşletme moduna geç". Owner mode has "Oyuncu moduna geç".
- **Owner mode tabs:**
  - **Bugün**: today's and this week's matches per field, Sahada players, "Geldi"
  - **Boş saatler**: post, import, close
  - **Rapor**: the month's numbers
  - **Profil**: pitch details, photos, facilities, the switch back
- **Which mode opens:** the app remembers the last mode. A verified owner who has never joined a match as a player opens in owner mode.
- **Pushes go to the right mode:** a tap on "Saat alındı" opens owner mode on that hour, whatever mode was last used.
- **Built as:** a second route group with its own tab bar, reusing the existing TabBar and screens. About 1 extra day.

## Several owners per pitch (21 Oct)

Today any number of people can claim a pitch, and the admin approves every claim. New rule:

- **First claim: the admin (you) approves**, as today. That person becomes the pitch's **Sahip**.
- **Later claims go to the Sahip**: a push "Ahmet K. Yıldız Halı Saha'yı yönetmek istiyor", with Onayla / Reddet in owner mode. Approved people become **Yönetici**.
- **Yönetici** can do everything day to day: post and close hours, see bookings and phones, mark "Geldi", host matches. **Only the Sahip** approves new people and removes a Yönetici. One rogue staff member can't hand the pitch to his friends.
- **Every owner of the pitch gets the pitch's pushes** (hour booked, hour free, 09:00 list).
- **Edge cases:**
  - The Sahip doesn't answer in 7 days: the claim goes to your Yönetim queue.
  - A rejected person says he is the real owner (the business was sold): "Yönetime bildir" sends it to you; you can make anyone Sahip or remove anyone.
  - The Sahip deletes his account: the longest-serving Yönetici becomes Sahip; with nobody left the pitch goes back to you.
  - Field names come only from the first claim. Today a later approved claim overwrites them; that changes.
  - The Partner deal and the 1,000 TL are per pitch, never per owner.

## Who plays: owner mode vs player mode (21 Oct)

- **Created in owner mode:** an owner-hosted match (exists). The owner runs it but **doesn't take a seat**: no check-in, no ratings, no show-up effect. His own pitches only, picked by field.
- **Created in player mode:** a normal match. He **takes a seat**, plays, rates and is rated, like any player, at any pitch. At his own pitch he skips the "sahayı aradım" checkbox, because he knows the schedule.
- Today the Maç kur screen has an "İşletmeci olarak" checkbox; the mode replaces it, so there is one rule to learn.
- An owner in player mode can join any match, including ones at his own pitch.

## Feature triage (owner side)

| Feature | Category | Reasoning |
|---|---|---|
| Claim pitch, name fields, photos, facilities | Exists | 10i, 10h |
| Owner-hosted matches with one-match-per-field check | Exists | 9F (0021) |
| **"İşletmem" tab**: today and this week at my pitch, every field | Must | Without it the owner never opens the app again |
| **"Boş saat aç"**: pick field, day, hours → bookable empty hours | Must | The whole offer is filling empty hours |
| **Player books an empty hour** in Maç kur at a partner pitch: "Boş saatler · anında onay" chips; picking one makes the match there and takes the hour | Must | The hotel part: no call, the pitch already said yes by posting the hour |
| Call path for other pitches: the creator ticks "Bu saatin müsait olduğunu sahayı arayarak kontrol ettim veya ederim" and calls at the minimum | Exists | Maç kur checkbox + the `booking` step (SPEC 5.3) |
| **Sahada players list per match** with "Geldi" | Must | The proof for the 3-match gate and the renewal talk |
| **Monthly report**: matches, players, hours filled | Must | What the owner pays for; one screen, from data we already have |
| Partner badge + gold pin + first in district list | Should | What the 1,000 TL buys; `is_partner` flag exists |
| **Photo or Excel of the schedule → empty hours** (AI) | Should | Most owners run a paper notebook; saves typing 20 hours a week |
| **Voice, step 1**: speak into the same box with the phone keyboard's microphone | Should | iOS and Android dictate Turkish already; zero extra code |
| Voice, step 2: an assistant that talks back | Won't (yet) | Running cost per call; build only if owners use step 1 |
| Commission per match | Won't (yet) | Needs online payment |
| AI phone agent that calls non-partner pitches | Won't (yet) | 10d; partner pitches need no call |

**MVP in one sentence:** an owner opens empty hours for the week in under 2 minutes; a player books one in two taps without calling; the owner sees which hours Sahada filled.

## Booking rules (my defaults, change any)

- **The hour is held from the moment the match is made.** The owner gets a push: "Saha 2 · Salı 17:00 Sahada'dan alındı · organizatör Emre A."
- **The match must fill by 12 hours before kick-off** (fixed, decided 21 Oct). If it doesn't, it cancels and the hour goes back to the owner's empty list, in time for him to sell it by phone. So an hour less than 12 hours away can't be booked as a fill-in-app match. It can still be booked with "Kadro bende", or the owner can open it as his own match.
- **"Kadro bende"** (decided 21 Oct): an organizer who already has his group takes responsibility for the whole hour. The match confirms at once and skips the 12-hour rule. Only organizers with 2+ played matches and 80%+ show-up can use it.
- **The owner can close an hour nobody has booked yet**, any time (he sold it by phone).
- **The owner can also open a posted hour as his own open match** (owner-hosted, exists) instead of waiting for a booking.
- **An organizer who cancels a confirmed booked match late gets the strike he gets today** (SPEC 5.3), and his show-up record shows it.
- **No deposit yet.** The pitch fee stays cash. A deposit for booked hours comes with online payment (10d), and is the strongest answer if no-shows hurt owners.
- **The owner sees the organizer's phone** for a booked hour (decided 21 Oct). The KVKK notice gets a line saying so, in the same build.

## Owner flow

```
1. Owner signs up as "işletmeci", claims the pitch (exists), admin verifies (exists)
2. İşletmem → "Boş saat aç": types, photographs or dictates "Salı 17-19, Perşembe 18 saha 2"
3. AI returns a list of hours; the owner unticks wrong ones and taps "Aç"
4. Each hour shows as "Boş saat · anında onay" on the pitch page and in Maç kur
5. Match day: owner sees the Sahada players and marks "Geldi"; month end: the report
```

## Player flow (partner pitch)

```
1. Maç kur → partner pitch → the empty hours for the chosen day
2. Pick 17:00 Saha 2, format, open or private → "Maçı yayınla" (no call checkbox)
3. Share the link or let strangers fill it; at the minimum it confirms (partner rule, exists)
4. Not full 3 hours before → cancelled, the hour goes back to the owner
```

## How the AI import works

- One Edge Function: it takes a photo, an Excel/CSV file or text and returns `[{field, date, start, end}]`. It uses the Claude API (key only in the Edge Function env), and nothing is written until the owner confirms. Saving the hours goes through a server function, so the server keeps every check (no overlap with a match or another hour on the same field).
- **Cost estimate:** one photo is about 1,600 input + 500 output tokens. On Haiku 4.5 ($1 / $5 per million) that is about $0.004, under 0.2 TL. On Sonnet about 0.5 TL. Either is nothing next to 1,000 TL.
- **KVKK:** a schedule photo carries customer names and phones, and sending it to a US model is a transfer abroad.
  - Ask owners to photograph the empty hours or cover the names.
  - The function returns only times and never stores the image.
  - The lawyer review must cover this (it is already on the to-do list).

## Cancellations and edge cases

The pitch is protected through **one accountable person, the organizer**: his phone is visible to the owner, and he gets the strikes. The organizer is protected by the **player rules**. Players can't owe the pitch directly, because the pitch fee is cash.

### Players (all matches, not only booked hours)

| When the player leaves | Today | New (decided 21 Oct) |
|---|---|---|
| Within 30 min of joining, kick-off more than 6 h away | Late cancel if under 24 h | **Free** ("changed my mind") |
| 24 h or more before kick-off | Free | Free |
| Under 24 h, before the fill deadline | Late cancel: counts like a no-show in the show-up rate | Same |
| After the fill deadline (12 h for booked hours, the join deadline elsewhere) | Late cancel | **Counts as a no-show**, and the leave screen says so in red before confirming |
| Any late leave where a bench or new player takes the seat before kick-off | Counts | **Forgiven**: no effect |
| 2 late leaves or no-shows in 30 days | Nothing | **7-day pause** on joining and booking; the screen shows the two dates and the end date |

- Today's show-up formula already weighs a late cancel the same as a no-show, so the score was already strict. What's new is the pause, the forgiveness when the seat is refilled, and the red warning.
- **No money fines until online payment exists.** A fine on a free service is a bad fit for Turkish consumer law. With payments, the fine becomes a kept seat fee or deposit (kapora), never a separate charge. The lawyer checks the wording.

### Owner side

| Situation | Rule |
|---|---|
| Owner sold a posted hour by phone, and a Sahada booking came in too | A booked hour can't be deleted. "Saati iptal et" needs a reason; the organizer may move to another posted hour at once, players may leave free. 2 in 30 days pauses the Partner badge until an admin reviews it. A 09:00 push lists today's Sahada hours so he catches it early. |
| Rain, snow, power cut, broken field | "Saha kullanılamıyor": cancels with no strikes for anyone; admin sees how often each pitch does it |
| Owner stops updating | Hours can be posted at most 14 days ahead and vanish when they pass. A Monday push: "Bu haftanın boş saatlerini aç" |
| Owner changes the price after a booking | The booked match keeps the price it was booked at (stored on the match) |
| Hour price | The owner sets it per hour (cheaper 17:00 is his tool); players see it, the organizer can't change it |
| 90 or 120 min match | Book 2 consecutive hours on the same field |
| Same-day empty hour (under 12 h) | Owner opens it as his own match (owner-hosted, exists): he carries the risk, so no fill deadline |

### Organizer side

| Situation | Rule |
|---|---|
| Two people book the same hour at once | The server takes the first; the second sees "Bu saat az önce alındı" |
| Someone books many hours to block a pitch | At most 2 upcoming booked hours per organizer, 1 for new accounts |
| Not full 12 h before | Cancelled, no strike (as today); the owner gets "17:00 Saha 2 tekrar boş" |
| Organizer cancels before the 12 h deadline | Free, the hour returns |
| Organizer cancels a confirmed booked hour | Organizer strike, +20 risk (exists); counts on his show-up |
| Confirmed, then players leave and it drops below the minimum | Stays confirmed (as today); the organizer owes the hour; bench moves up; open seats stay visible |
| Organizer moves the time | To another posted hour: instant. To an unposted time: the call path. The old hour returns to the owner |
| Nobody, or only a few, show up | "Disputed" (exists). The owner's "Geldi" marks count as evidence; "Gelmediler" from the owner gives the organizer a strike and no-shows to the absent |
| "Kadro bende" group doesn't come | Owner reports it: organizer strike, no "Kadro bende" for 60 days |

## Build time (one developer with Claude Code)

| Piece | Days |
|---|---|
| İşletme modu: switch, own tab bar, Bugün (week per field, Sahada players, "Geldi") | 4 |
| Boş saat aç: `pitch_slots` table, bulk insert, overlap checks, auto-release | 2.5 |
| Booking an empty hour in Maç kur: slot chips, take/release the hour with the match, owner push | 3 |
| Monthly report screen | 1 |
| Partner: badge, gold pin, district ordering, admin toggle | 1.5 |
| AI import: Edge Function, confirm screen, photo/XLS/text input | 3 |
| Player leave rules: 30-min grace, after-deadline = no-show, refill forgiveness, 7-day pause, red warning | 2 |
| "Kadro bende", owner cancel reasons, booking limits, 09:00 and Monday pushes, KVKK line for the organizer's phone | 2 |
| Several owners: Sahip/Yönetici, Sahip approves claims, 7-day fallback to admin, remove, handover; mode decides seat or no seat | 2 |
| Design check, pgTAP, Maestro flow | 2 |
| **Total** | **about 23 days** |

The voice assistant that talks back is extra: 1 to 2 weeks plus a running cost per minute. It waits for the trigger below.

## What waits, and the trigger to revisit

| Feature | Why it feels important | Why not now | Revisit when |
|---|---|---|---|
| Voice assistant that talks back | It is the impressive demo | Dictation plus the same AI already covers "say your hours" | 5 owners use the import box every week |
| Commission per match | Scales with use | Cash pitch fee means invoices and disputes | The pitch fee is paid in the app |

## 6-week pitch pilot (Malatya first, Samsun the same steps 2 weeks later)

| Week | Founder | Claude |
|---|---|---|
| 1 | Pick the domain. Visit 8 pitches at 15:00 to 17:00 (top of `marketing/prospects/pitches.csv`); sign 3 founding partners; collect each one's empty hours by WhatsApp | Builds the İşletmem tab and Boş saat aç |
| 2 | Hang the posters; enter partners' hours with them on their phone | Partner badge, report; the poster design (A4 gişe, A5 changing room) |
| 3 | Push the partner hours to captains and pages ("Salı 17:00, Kuzey Park, 4 yer") | AI import |
| 4 to 6 | Weekly WhatsApp to each owner: "Bu hafta 6 saatini doldurduk" | Fixes from owner feedback |

**Success after 6 weeks:** each partner has 3+ Sahada-filled hours a month, and 2 of 3 owners open hours without the founder.
**Test with the first owners:** do they open empty hours on their own in week 4? If not, the panel is not the problem; filling is.

## Launch criteria (owner side v1)

- [ ] A verified owner opens 5 hours on 2 fields in under 2 minutes
- [ ] A player books one of them without the call checkbox; two players can't take the same hour (server)
- [ ] An unfilled booked match cancels 12 hours before and the hour is free again
- [ ] A player who leaves after the fill deadline sees the red warning; 2 such leaves pause him for 7 days; a refilled seat is forgiven
- [ ] Overlap with an existing match on the same field is refused (server)
- [ ] A Sahada player joining shows in İşletmem within a minute (push to the owner)
- [ ] "Geldi" by the owner counts as check-in
- [ ] Report numbers match the database for one test month
- [ ] Photo import of a sample paper page gets 9 of 10 hours right, nothing saved without confirmation
- [ ] Dark and light design check passes

Saved to `founder/pitch-partner-plan.md`. Next: `/founder:pricing-strategy` (fold in 1,000 TL and the 3-match gate), `/founder:pitch-deck` (the owner story for investors).
