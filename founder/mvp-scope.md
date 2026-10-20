<!-- /founder:mvp-scope · 2026-10-20 · input: Sahada: the app is already built (see docs/BUILD_PLAN.md). Scope what the launch in Malatya/Samsun really needs vs what to cut or defer. -->
# Sahada launch scope

The app is built, so this scope is about what to **show** at launch, what to **finish**, and what to **hide**. A new player in Malatya should see one clear job, not 20 features.

## Feature triage

| Feature | Category | Reasoning |
|---|---|---|
| Phone + code sign-in | Must have | Players arrive from an ad; a password screen loses them |
| Keşfet list and map, near me | Must have | The newcomer's only job: find a game tonight |
| Maç kur | Must have | Without captains' matches the map is empty |
| Join a seat + live lobby + confirm at minimum | Must have | The moment of value |
| Location check-in, "Geldi", organizer removal | Must have | Trust is the edge over WhatsApp (`competitor-matrix.md`) |
| Push reminders (1 h, 10 min) | Must have | Without them no-shows rise; needs the Apple Developer account |
| Share match to WhatsApp / SMS | Must have | The only free growth loop |
| Player card + post-match ratings | Should have | The retention hook, useful from the second match on |
| Crews, favorites, "repeat this match" | Should have | Turns one game into a weekly one; useful from week 3 |
| Match chat | Should have | Captains already have WhatsApp; nice, not needed day 1 |
| "Bizi nereden duydun?" after sign-up | Should have (build now) | The cheapest attribution; without it 10,000 TL of ads can't be judged |
| Share card to Instagram Stories | Should have (build now) | Free distribution of the one unique feature |
| Pitch claims and owner editing | Should have | Helps partner pitches; not needed by players |
| Women-only matches | Should have | Keep it; costs nothing, matters to a segment |
| Şehrin enleri leaderboard | Won't have at launch | An empty leaderboard looks dead; turn the Supabase switch on once a city has 30 check-ins a month |
| Sahada Kupası tournaments | Won't have at launch | Needs density; run the first cup by hand in week 2 to 4 instead |
| Oyunda (gamer tags) | Won't have | Unrelated to the core job |
| Pitch live stream links | Won't have | No Malatya or Samsun pitch has one yet |
| Paid seats / iyzico checkout | Won't have | Launch is free; no company yet |
| Owner-hosted seatless matches | Won't have | Owners aren't the launch audience |
| Auto-booking a pitch by AI phone call | Won't have | 10d idea; needs payments and volume first |

## MVP definition

A player new to Malatya can open the app, find a match tonight within 25 km and take a seat in under 2 minutes, and gets checked in automatically when they arrive.

The features that make it possible:
1. Phone sign-in
2. Keşfet list and map
3. Join a seat and lobby
4. Maç kur (captains)
5. Location check-in with reminders
6. Share to WhatsApp

## Critical user flow

```
Step 1: Player taps an Instagram ad or a captain's WhatsApp link (10 s)
Step 2: Signs in with phone + code, sets name and position (60 s)
Step 3: Sees "Yakınında · 3 maç açık" and opens tonight's match (15 s)
Step 4: Taps "Maça katıl", sees their card in the lineup (15 s)
Step 5: Shares the match to a friend; arrives and is checked in automatically
```

## Technical scope

| Item | Build or buy | Status / time (solo) |
|---|---|---|
| Auth (phone OTP) | Buy: Supabase Auth + Twilio Verify | Done |
| Database, RPC, cron | Buy: Supabase | Done |
| Push | Buy: Expo notifications (APNs, FCM) | Code done; needs the Apple Developer account and a Firebase project |
| Maps | Buy: Apple Maps on iOS, Google Maps SDK on Android | iOS done; Android needs the restricted API key (0.5 day) |
| "Bizi nereden duydun?" | Build | 1 day (one question, one column, a Metrik breakdown) |
| Share card to Stories | Build | 2 days (render the card to an image, share sheet) |
| Universal links on the final domain | Build + buy a domain | 1 day after the domain is bought |
| Store listings | Build | 2 days (screenshots, keywords, preview video from Reel 4) |
| **Total remaining** | | **about 7 working days** |

**Hosting.** Supabase's free plan gives a 500 MB database and 50,000 monthly active users, but pauses a project after one week of inactivity and has no daily backups; Pro is $25 a month with daily backups for 7 days ([Jetadmin, 2026](https://www.jetadmin.io/blog/supabase-pricing-2026-guide-to-plans-limits-and-real-world-costs/)). Move to Pro before the launch week: a paused or lost database in launch week costs more than $25.

## What you're not building yet

| Feature | Why it feels important | Why it waits | Revisit when |
|---|---|---|---|
| Paid seats and the 15 TL fee | It's the business model | Charging before density kills the first matches | 3 cities pass the 60/40/10 targets |
| Sahada+ subscription | Recurring revenue | Nobody pays for an app with 10 matches a week | 500 weekly active players in one city |
| Auto-booking by AI call | Removes the captain's last chore | Needs payments, volume, and pitch trust | 5 partner pitches ask for it |
| More cities | Bigger numbers | Each city needs its own 20 captains | The first city has 20 matches a week for 4 weeks |
| Tournaments in the app at scale | Great content | Needs teams that already play | A city has 50 regular players |

## Launch criteria

Must work:
- [ ] Sign-in on a real Android and a real iPhone with a real SMS
- [ ] A match created on phone A shows on phone B's map within seconds
- [ ] Join, leave, and the lobby filling live
- [ ] Push reminders arrive 1 h and 10 min before kick-off
- [ ] Check-in at a real pitch on a real phone
- [ ] A shared match link opens the app (or the store) from WhatsApp
- [ ] "Bizi nereden duydun?" stores the answer
- [ ] Supabase on Pro with backups

Can be rough: the tournament and leaderboard screens (hidden or switched off), Android map styling, empty states in cities you are not launching.

**The one thing to test with the first 10 users:** does a stranger who joins a match actually show up? Count joins vs check-ins on the first 10 matches.
