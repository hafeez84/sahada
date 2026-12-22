# Sahada — Product Spec (v1)

Source of truth for business logic. If code and this file disagree, this file wins
until it is updated deliberately.

---

## 1. Product in one paragraph

A player opens the app, sees matches forming nearby, and reserves a seat by paying a
15 ₺ service fee. The 200-ish ₺ pitch fee is paid in cash at the pitch. Any user can
create a match for free at any pitch. When enough players have joined (the
threshold), the organizer calls the pitch and books it (or, at partner pitches,
the match confirms automatically). On match day players are checked in by
location when they open the app at the pitch, or by the organizer. After the match everyone rates teammates, marks no-shows, and can
repeat the match next week with the same group (a "crew").

Launch city: Malatya. Language: Turkish. Currency: TRY.

---

## 2. Roles

| Role | Who | Can do |
|---|---|---|
| Player | any signed-in user | browse, reserve/cancel seats, check in, rate, report, join crews |
| Organizer | the user who created a match | everything a player can + manage that match (booking, cash tracker, remove player, cancel) |
| Partner pitch | pitch flagged `is_partner` (admin switch on the pitch page, `admin_set_partner`) | a badge, a gold pin and a better place in Maç kur's list. Owners open their own matches (10n, AI ile maç kur); those confirm automatically at threshold (no phone call) |
| Pitch owner | verified `pitch_owners` row: **Sahip** (the first claim, approved by an admin) or **Yönetici** (later claims, approved by the Sahip) | "İşletme modu": posts and closes hours, sees bookings with the organizer's phone, marks "Geldi", hosts seatless matches, cancels a booked hour with a reason. Only the Sahip (or an admin) approves claims and removes Yöneticis (0060). A **pending** claimant already works in owner mode; what they prepare stays hidden until approval (10m, §4) |
| Admin | us | reviews reports and risk queue via Supabase Studio + SQL views |

---

## 3. Accounts and onboarding

Screens: Splash → Welcome → PhoneEntry → OtpVerify → City → Role → (player) ProfileSetup → Card → Permissions → Explore, or (pitch admin) Tesisini seç → Permissions → owner mode (10m).

- City (10m): "Konumumu kullan" asks for location once and maps it to a province; a refusal (or no province found) opens the list of all 81 provinces with search. Role: *Oyuncuyum* or *Saha yöneticisiyim*.
- A pitch admin gives a name only (profile with `is_player = false`: no birth year, positions or card), picks the facility and its fields, sends the claim and lands in owner mode. "Oynamaya geç!" on the Tesis tab later fills in the player fields (`is_player = true`) and makes the card; from then on the account switches modes in Kartım / Tesis. Until then the account can't join or create player matches (`player_required`, 0071).

- Phone number is the only login (sign-up and sign-in are the same flow). Turkish mobile numbers only in v1 (+90 5XX…).
- One account per phone number. Phone number is never shown to other users, with one exception: the organizer of a match sees the numbers of the players holding a seat in it, to call them (OrganizerManage, `match_phones`, 0037). The KVKK Aydınlatma Metni must say so.
- OTP: 6 digits, "Kodu tekrar gönder" after 180 s (no voice-call fallback). After 3 wrong codes → 10 min lockout (server-side: codes are checked by the `verify-otp` edge function, which refuses a locked number and counts failures; 0072).
- Required at sign-up: KVKK Aydınlatma Metni acknowledgement + Terms acceptance (store `kvkk_accepted_at`, terms version). The box starts ticked (product decision; confirm with a lawyer that a pre-ticked acknowledgement is acceptable).
- Optional: commercial message consent, push only (no marketing SMS or e-mail, so no İYS registration). Store `marketing_consent` + timestamp. Default false.
- ProfileSetup: first name, last name (shown as "Mert K."), city (from the City step), positions (Kaleci/Defans/Orta saha/Forvet — at least one, any number; the first picked is the primary, `profiles.positions`, 0033), level (Yeni başladım/Orta/İddialıyım), gender (Kadın/Erkek/Belirtmek istemiyorum — used only for women-only matches), photo (optional at sign-up, required for Verified). Optional "Kart görseli" (`profiles.avatar`, 0047): one of 18 illustrated faceless moves (rövaşata, panenka, rabona, kafa golü, kaleci uçuşu, frikik, kayarak müdahale, diz kayarak sevinç; 0050 adds falsosuz frikik, dar alanda çalım, gökkuşağı, uzaktan füze, Marsilya dönüşü, elastiko, akrep vuruşu, makas, Cruyff dönüşü, aşırtma), bundled in the app; cards show avatar → photo → initials. No real players or game looks (licences). The photo still decides Verified.
- Birth year (required, 18+ since 0052, was 16+ in 0039): others see the age only (current year − birth year), never the year. Profiles from before 0039 are sent back to ProfileSetup once to add it.
- Public player profile (`/player/[id]`, `public_profile`, 0040): "Mert K.", age, positions, city, join month, player card, matches played, matches organized (played), MVP count, fair play. Blocked pairs can't open each other.
- MVP ("Maçın oyuncusu", 0040): on the rating screen each checked-in player may vote for one other checked-in player; most votes wins, ties count for everyone tied.
- Permissions screen asks for notifications (skippable); location is asked on the City step.
- Account deletion is in Settings (App Store requirement). Deletion anonymises the profile, keeps payment rows for accounting. An organizer with upcoming matches (open/booking/confirmed) must cancel them first (`has_upcoming_matches`); past matches stay, anonymised.

---

## 4. Pitches

- Pitch record: name, city, district, address, lat/lng, phone, indoor/outdoor, pitch count, `is_partner`, status (pending/approved/rejected).
- Near me (0055): with a position fix (read again each time the screen is opened, ~100 m precision), Keşfet's match list and Maç kur's pitch picker show everything within 25 km of where I am now, whatever the city, nearest first (a distance filter can narrow it); a typed pitch search also finds pitches in my profile city. Without location: my profile city, as before. Cups and Şehrin enleri stay on the profile city; the map shows every city.
- Keşfet's map (10k, 0059) covers all of Türkiye: every open match, and every listed pitch (approved or unverified) in the visible area. It opens on ~30 km around me (with a position fix) or around my profile city (the median of its pitches); zooming out shows the rest. Zoomed out, pitches group into count bubbles (tap zooms in); zoomed in, each pitch is a pin. Tapping a pitch shows its card: rating (ours, else Google's), call, Google Maps / Apple Maps (iOS), "Bu sahada maç kur" and details. Maç kur's pitch map shows the same pins, bubbles and card (with "Seç") while nothing is searched or filtered; with search text or a filter chip it shows those results only. The list/map switch is a floating button at the bottom right.
- Users can add a missing pitch from PitchPicker (or Profil → Sahalarım, which also claims it). New pitches are `pending` and hidden from everyone — the person who added it too — until an admin approves them in Yönetim → Sahalar; only then can matches be created there. Rejected pitches (and pitches hidden after a report) stay hidden for good, also from the creator's Sahalarım. (0031)
- Sign-up asks "Halı saha işletmecisi misin?" (Hayır / Evet, the same angled choice as the level). Evet: the next step is the claim screen (back reopens profile setup, where it can be set back to Hayır): pick the pitch (or add it), name each field in it (at least one; empty names become "Saha N"; up to 20, all different), send the claim; then another pitch or on to the card step. Claims from Sahalarım ask for field names too. The names wait on the claim and become the pitch's field labels and field count when an admin verifies it. (0054)
- Adding a pitch: name, district, full address and the location — the user taps the map / drags the pin (starts at their position; the address fills in from the pin) or types the address and finds it on the map. Reviewers see address, pin (mini map + "Haritada aç"), indoor/outdoor, public flag, phone status and who added it. (0032)
- "Halka açık saha" (public pitch, e.g. parks/municipal fields): no phone needed; matches there are always free (`create_match` sets the price to 0) and confirm at the threshold without the booking step, like partner pitches.
- Adding a non-public pitch requires its phone (no SMS code since 0034: the adder's own number is verified at sign-in, and admins call the pitch before approving). It is stored unverified (`phone_verified_at` null) until an owner verifies it.
- Seed data: we enter Malatya pitches manually (name, phone, location). Google Maps data (decided 2026-10-20, replacing the earlier "no scraping" rule; the ToS risk is accepted): a one-off gosom/google-maps-scraper crawl gave matched pitches Google's pin, phone and rating, and added unmatched Google pitches as `unverified` (source `google`). Owner-placed pins, verified pitches and phones a person gave or confirmed are never overwritten. Google's rating lives in `google_rating` / `google_rating_count`; `rating_avg` / `rating_count` stay our own post-match ratings. (0057)
- **Owners and their matches (10l, 0060–0064; 10n).** Several owners per pitch (Sahip / Yönetici, see §2); claiming again after a Sahip's "no" goes to the admin; when a Sahip deletes his account the longest-serving Yönetici takes over. Since 10n owners open matches, not empty hours: posted hours (`pitch_slots`, 10l) are no longer posted or shown, and old booked hours play out as before (the owner may still cancel one: "Saha kullanılamıyor" / "Başka gruba verdim", no strikes). Owners open matches with "AI ile maç kur": voice, a photo (camera or gallery), Excel/CSV or text go to the `owner-import` edge function (Claude API, or a free OpenRouter model while testing; voice needs an audio model, so OpenRouter), which suggests matches (field, day, hour, and format/price when said; the owner's defaults fill the rest). Nothing is stored; 20 a day. The owner fixes a suggestion by tapping it or by saying/typing a correction, unticks the rest (clashes and starts inside 3 h come unticked) and opens the ticked ones: one `create_match` each, owner-hosted, the owner takes no seat; failed ones stay listed with the reason. "Elle kur" is the one-match form, also opened on a chosen day from Maçlar ("Maç kur" / "Maç ekle"). Every verified owner of the pitch can cancel its owner-hosted matches, not only the one who opened them (0070; players see "Saha maçı iptal etti"). Partners get a gold pin and rank as if 2 km closer in Maç kur's list.
- **Before approval (10m, 0065–0066).** A pending claimant works in owner mode at once: hours they open are `pending` and matches they open are `draft` (owner-hosted, no seat), visible only to them; they don't see other organizers' matches or phones and can't edit the pitch's info yet. Field names come from their claim while the pitch has no Sahip. Approval (admin, or the Sahip for a Yönetici) publishes everything: pending hours go public, drafts open unless their join deadline passed or the field was taken meanwhile (then cancelled), favorites hear about them, and the owner gets "Hazırladıkların yayında". Rejection deletes the pending hours and cancels the drafts.
- Pitch page (0045/0051, like Altıpas): photos (up to 5, verified owners and admins upload; everyone sees), "Canlı izle" link to the pitch's camera stream (e.g. varsistemi.com) with a red CANLI badge on pitch cards, the pitch picker and the match page, "Tesis özellikleri" (duş, soyunma odası, otopark, kafeterya, krampon kiralama, Wi-Fi, kamera / maç kaydı; owners and admins set them), WhatsApp + call, the pitch's open matches and "Bu sahada maç kur". Keşfet lists the nearest camera pitches ("Kameralı sahalar"). Only facts we checked go in: varsistemi's facility lists are a template (every Malatya page shows the same five), so we take only its camera flag and link. Per-match goal clips need a varsistemi partnership (not built).

---

## 5. Matches

### 5.1 Fields
- format: 5v5 (10), 6v6 (12), 7v7 (14), 8v8 (16) → default capacity = 2 × side.
- `min_players` (threshold): default capacity − 2, organizer adjustable between 6 and capacity.
- `pitch_price_kurus`: organizer enters the hourly pitch price. `seat_price_kurus = ceil(pitch_price / capacity)`, rounded up to the next 5 ₺ for easy cash.
- `service_fee_kurus`: from `app_config.service_fee_kurus` (1500) at creation time; stored on the match so later price changes do not affect it.
- `join_deadline`: default starts_at − 3 h. Options: 1 h, 3 h, 6 h, 24 h before.
- `bench_slots` ("Yedek oyuncu", 0–3, default 0): bench seats on top of capacity. They open only when the field is full; bench players have no side, don't count toward `min_players` or capacity, and pay the same seat price in cash. When a field seat frees before kick-off, the earliest bench player moves up to the emptier side and is notified ("Kadroya girdin").
- `women_only`: only profiles with gender = female can reserve.
- `level`: optional hint, not enforced.
- `share_code`: 6-char code for links `sahada.top/m/{code}` (deep link `sahada://m/{code}`).

### 5.2 Who can create
| Trust level | Open matches as organizer at once |
|---|---|
| new | 1 |
| verified | 3 |
| trusted_organizer | 10 + recurring |
Users on risk hold cannot create matches. Creation is free. The organizer's own seat is free of the service fee and counts toward the threshold.

### 5.3 Lifecycle (state machine)

States: `open → booking → confirmed → played` plus `cancelled`, `disputed`.

| From | Event | To | Side effects |
|---|---|---|---|
| open | reserved count ≥ min_players, a **booked hour** (or public pitch, or owner-hosted) | confirmed | notify all "Maç onaylandı" |
| open | reserved count ≥ min_players, otherwise | booking | `booking_deadline = least(now()+120 min, starts_at − 60 min)`; notify organizer "Rezervasyon zamanı" |
| booking | organizer `confirm_booking(name)` | confirmed | store `booked_under_name`; notify all |
| booking | now > booking_deadline | cancelled | refund all service fees; organizer strike (+30 risk) |
| open | now > `fill_by` (booked hours: 12 h before) or else join_deadline, and reserved < min_players | cancelled | refund all; notify "Maç dolmadı, 15 ₺ iade edildi" |
| open/booking/confirmed | organizer cancels | cancelled | refund all; if it was confirmed → organizer strike |
| confirmed | now > ends_at and checked_in ≥ ceil(min_players/2) | played | un-checked-in reserved → `no_show`; open ratings for 48 h |
| confirmed | now > ends_at and checked_in < ceil(min_players/2) | disputed | admin review; no automatic strikes; no refunds until reviewed |

- Seats stay reservable in `booking` and `confirmed` until capacity or join_deadline.
- A cancelled match can never reopen. "Saha dolu mu? Yeni saat öner" moves the same match to a new time (§5.5) instead of cancelling it.
- The lifecycle job `run_lifecycle()` runs every 5 minutes (pg_cron) and also after every reservation/cancellation for the affected match.

### 5.4 Organizer booking window (non-partner pitches)
Screen: BookingWindow. Shows countdown, "call pitch" button (tel:), three steps, "booked under which name" input, confirm button, and "Saha dolu mu? Yeni saat öner". Pitch fee reminder: "Saha payı sahada nakit ödenir · N × seat_price".

### 5.5 Changing date/time (pitch busy)
At creation the organizer confirms "Bu saatin müsait olduğunu sahayı arayarak kontrol ettim veya ederim." If the pitch turns out to be busy, OrganizerManage → "Tarihi veya saati değiştir" (`reschedule_match`):
- Organizer only, while the match is `open` or `booking` (a confirmed match is already booked).
- Same rules as creation: the join lead time (starts_at − join_deadline) and the duration are kept; the new start must leave that lead time (and ≥ 2 h while `booking`, to call the pitch); no overlap with the organizer's other matches (owner-hosted: with other matches on the same field). In `booking`, `booking_deadline` restarts.
- Every player already in (held/reserved, not the organizer) gets a notification with the new time.
- Those players may leave with a full refund and no reliability effect until the new join deadline (`free_leave_after_reschedule`). Doing nothing = accepting the new time; they keep their seat. Players who join after the change follow the normal §6.3 rules.

---

## 6. Seats and payments (v1: service fee only)

### 6.1 What is paid where
- In app: service fee (15 ₺) per seat. Guarantees the seat.
- At pitch: seat price in cash, to the organizer (non-partner) or pitch desk (partner). The app only **tracks** it (organizer's cash tracker); it never processes it.
- "Pay everything in app" is shown disabled ("partner sahalarda yakında"). Not in v1.
- One account = one seat. No guest seats in v1.

### 6.2 Reserve flow
1. `reserve_seat(match_id)` RPC validates: match is open/booking/confirmed; now < join_deadline; seats left (count held + reserved + checked_in < capacity); user not already in; not blocked by/blocking organizer; women_only rule; user not on hold/banned; payment velocity limits (see §9).
   Creates `participants(status=held, hold_expires_at=now()+10 min)` and `payments(status=initiated, amount=service_fee)`. A held seat counts as taken.
2. App calls Edge Function `payments-init {payment_id}` → iyzico Checkout Form initialize (price "15.00", currency TRY, conversationId = payment_id, basket item "Hizmet bedeli – {pitch} {date}", callbackUrl = payments-callback). Returns the hosted payment page URL.
3. App opens that URL in a WebView (3D Secure happens inside it; screen Payment3DS is our wrapper).
4. iyzico posts a token to `payments-callback`. The function retrieves the result from iyzico by token, verifies status SUCCESS, paid price = expected amount, conversationId = our payment id, and that the payment is still `initiated`. Then in one transaction: payment → succeeded, participant → reserved, run lifecycle for the match. Redirect the WebView to `sahada://payment/success?payment={id}` (or `/failed`).
5. Failure: payment → failed, participant stays `held` until hold expiry so the user can retry (PaymentFailed screen shows "Yerin 10 dakika boyunca senin için tutuluyor").
6. Hold expiry: lifecycle job sets expired holds to `expired` and frees the seat. If a success callback arrives for an expired hold and the seat is still free → accept; if the match is full → refund immediately.

Always verify iyzico request/response fields against the current official docs (https://docs.iyzico.com) — do not rely on memory.

### 6.3 Cancellation and refunds
| Situation | Service fee | Reliability |
|---|---|---|
| Player cancels within 30 min of joining, kick-off ≥ 6 h away ("grace", 0062) | refunded | no effect |
| Player cancels ≥ 24 h before start | refunded | no effect |
| Player cancels < 24 h before start, before the fill deadline | kept | counts as late cancel |
| Player cancels after the fill deadline (`fill_by`, else join_deadline) | kept | late cancel **and a strike** (red warning first) |
| A late canceller's seat is taken before kick-off (bench moves up or someone joins) | refunded | forgiven: no effect |
| 2 strikes (no-shows or after-deadline leaves) in 30 days | — | `paused_until` = +7 days: cannot join or create as a player; Kartım shows the end date |
| Match cancelled (didn't fill, booking timeout, organizer cancel) | refunded to everyone | no effect for players |
| Organizer removes a player | refunded | no effect |
| Player leaves after the organizer changed the time (joined before the change, before the new join deadline) | refunded | no effect |
| Player no-show | kept | counts as no-show |

Refunds: set payment `refund_requested`; the `payments-refund-worker` Edge Function (cron every 2 min) calls iyzico cancel/refund and sets `refunded` / `refund_failed` (retry 5×, then alert). Refunds never block the UI.

### 6.4 Legal items on checkout (confirm wording with a lawyer)
- Checkbox: "Ön Bilgilendirme Formu ve Mesafeli Hizmet Sözleşmesi'ni okudum." (link to both).
- Invoice (e-arşiv) for each service fee → integrate an e-invoice provider before live payments (decide with accountant).
- Refund/cancel policy text as on the Checkout mockup.

---

## 7. Match day and after

### 7.1 Check-in (simplified 2026-10-20, 0056)
- Opens 30 min before start, closes 30 min after start; confirmed matches only. No QR code.
- By location (primary): whenever the app opens or comes back to the front inside the window, it checks the player in if location is already allowed and they are within 300 m of the pitch (`check_in`, foreground only, never prompts). Success shows a banner "Sahadasın!". The match-day screen tries once too and has "Buradayım", which asks for location.
- By the organizer: OrganizerManage → "Gelenler" card, and "Geldi?" on each player row (`organizer_mark_arrival`), from the window opening until the match ends. The organizer can take back their own mark, not a location check-in. The organizer is checked in the same ways.
- Pushes: 1 h before and 10 min before ("Sahadaysan uygulamayı aç, girişin otomatik yapılsın"); reminders run every minute.
- Stored per seat: `checkin_method` (`gps` | `organizer`), distance for location. Location rejects are logged (`checkin_reject`).

### 7.1a Organizer takes a player out (0056)
- Before kick-off, OrganizerManage → player menu → "Maçtan çıkar" (`organizer_remove_participant`): the seat becomes `removed`, the player gets a polite notification ("Kadroda yer alamadın"), can't rejoin that match (`removed_by_organizer`), and the first bench player moves up. No effect on the removed player's reliability. Logged as `organizer_remove`.
- To decide, each roster row shows the player's show-up rate ("%92 katılım") and fair play; under 70% or under 3.0 gets "Dikkat". New players show "Yeni oyuncu".

### 7.2 Cash tracker (organizer)
On OrganizerManage each player row has "Nakit al / Nakit alındı". Header: "6/14 nakit alındı · 1.200 ₺ / 2.800 ₺". Purely informational, helps the organizer.

### 7.3 Ratings
- Open for 48 h after `played`. Only checked-in participants can rate other checked-in participants.
- Per teammate: 1–5 stars (fair play). Optional skill ratings 1–5 for HIZ/ŞUT/PAS/DRİ/DEF/FİZ ("yeteneklerini puanla"); they move the player card (§7.5).
- "Geldi / Gelmedi" toggle: raters can flag a no-show; ≥ 2 flags on someone who is also not checked in confirms `no_show`.

### 7.4 Repeat and crews
- After a played match: "Haftaya aynı saat?" → creates a new match same pitch/time +7 days with the same settings; everyone from the old match gets a 24 h priority window (notification + seats visible only to them for 24 h).
- "Bu grubu ekip olarak kaydet" → crew with all checked-in players (they get a notification and can leave).
- Crews are listed in the Favoriler tab (§7.6) with "Bu ekiple maç kur"; also on the profile.

### 7.5 Reliability shown on profile
`reliability = checked_in / (checked_in + no_show + late_cancel)` over the last 20 reserved seats. Show "Yeni" until 3 data points. Also: matches played, fair-play average.

**Player card** (FIFA-style, top of the profile; `player_card()`, 0033): six attributes HIZ ŞUT PAS DRİ DEF FİZ start from the signup level (Yeni başladım 55 / Orta 70 / İddialıyım 82) with a small nudge for the primary position (e.g. Orta saha PAS +6, Forvet ŞUT +6, Defans DEF +6). Each teammate skill rating (1–5 → 40/55/70/82/94) pulls the attribute; the starting value counts as 5 ratings. Overall = average of the six, 30–99. Rating-ring ratings (§9.2) don't count. Tier colour: bronze < 65 ≤ silver < 75 ≤ gold.

### 7.6 Favoriler (tab, replaced Ekipler)
- Supported club ("Tuttuğun takım", `profiles.fav_club`), shown on the profile.
- Favorite pitches (heart on a match's pitch, or "Favori saha ekle" → pitch picker). Upcoming matches at favorite pitches are listed.
- Favorite crews: a heart on any crew the user is in.
- A new match at a favorite pitch, or opened by the owner of a favorite crew, notifies the user — at most **one such notification per user per hour**, however many matches open (`notify_favorites` trigger). Not across blocks; women-only matches only notify women; never the organizer. "Bu ekiple maç kur" also tells that crew's other members once, when the match opens (`invite_crew`, 0072).

### 7.8 Sahada Kupası (0047, non-cash v1)
- Admins create a cup at an approved **partner** pitch: title, start, format, 4 or 8 teams, registration deadline (after now, before the start), prize as text. **Prizes are non-cash** (jerseys, free pitch hours); no entry fees. Cash prizes wait for the company and a finance plan.
- Teams are crews. A crew's owner registers it while the cup is open and before the deadline; the crew needs at least one side's players (5v5 → 5 members). Full cups close; withdrawing before the deadline reopens a spot. Owners on hold can't register.
- The day runs at the pitch (fixtures decided there; no in-app bracket or scores in v1). After the start an admin records the champion and optionally the runner-up, or cancels the cup.
- Members of registered crews get notifications on registration (their crew), result and cancellation. Keşfet shows the next upcoming cup in my city; "Kupalar" lists upcoming cups and those finished in the last 30 days.

### 7.9 Weekly habit (0048)
Football is weekly, so the app aims for one match a week, not daily opens.
- **Monday digest:** Monday 19:00 Istanbul (pg_cron `sahada-weekly-digest`). Players with "Yakındaki yeni maçlar" on, a city, no seat in any match before next Monday and at least one joinable match in their city that week (the `list_matches` rules: public, open/booking/confirmed, before the join deadline, a field seat left, women-only and blocks respected) get one push naming the soonest one. Once per ISO week.
- **Card moved:** daily 11:00 Istanbul (`sahada-card-moves`). Players rated in the last 24 h whose card overall differs from the one they last heard about get "Kartın yükseldi: 72 → 73" (or "güncellendi" when it dropped); tapping opens Kartım. A player's first value is stored silently.
- **Şehrin enleri:** my city's month (this or last, Istanbul months), top 10 each by check-ins, MVP awards (most votes in a match, ties count) and average fair play received (3+ ratings that month); my own place under the list. Deleted players and anyone in a block with me are left out. A tile on Keşfet shows the month's match leader (or an invite to get on the list while it is empty); `app_config.explore_leaderboard` (true/false, 0059) shows or hides that tile. The board opens from that tile (no link on Kartım).

### 7.10 Oyunda (0049)
- A player lists the games they play (EA FC, eFootball, Valorant, CS2, LoL, PUBG Mobile, Fortnite, Rocket League; at most 8) and their account names (PSN, Xbox, Steam, EA ID, Riot ID, Epic, Konami ID). Edited from Kartım ("Oynadığın oyunları ekle" / "Düzenle"), stored on `profiles.games` / `profiles.gamer_tags`.
- Every signed-in user sees them on the player's profile (public_profile), with a copy button per name; blocked pairs see nothing, as for the rest of the profile.
- The database checks are the rule: known games and accounts only, each name 2–40 characters, no control characters or line breaks. Offensive names go through "Bu oyuncuyu bildir".

### 7.7 Match chat
- Each match has a group chat. Members: the organizer and everyone holding a seat (held/reserved/checked-in). Leaving the match removes access.
- Members see all earlier messages and new ones live. Messages are 1–1000 chars, max 20 per minute per user, written via `send_match_message`; no chat in a cancelled match.
- Messages from users I blocked are hidden from me.
- Photos (0037): one per message, optional caption. The app shrinks them before upload (longest side 1600 px, WebP 0.7 — typically 100–350 KB) and stores them in the private `chat` bucket under `<match>/<user>/`; only that match's chat members can read them (short-lived signed links).

---

## 8. Trust levels

| Level | How to get it | Unlocks |
|---|---|---|
| new | verified phone | join matches, organize matches (see limit below) |
| verified | photo + ≥ 2 checked-in matches + no open reports | "Doğrulanmış oyuncu" badge |
| trusted_organizer | ≥ 5 hosted played matches, organizer cancel rate < 10 %, no strikes in 60 days | recurring matches, "Güvenilir organizatör" badge |

Organizer limit (all levels): up to 10 open/booking/confirmed matches at once, and no two of an organizer's own matches may overlap in time (`organizer_time_conflict`). Enforced in `assert_organizer_slot()`.

Recomputed nightly (`run_trust_risk`, 03:00 Istanbul) and for the organizer and checked-in players when a match is played; also when a report about the user is filed or resolved. Downgrade automatically when conditions stop holding. Ruling: trusted_organizer also requires the verified conditions.

---

## 9. Fraud and abuse (rule-based v1)

Principle: the design removes most fraud (no user ever receives other users' money through the app). Detection handles the rest.

### 9.1 Event log
Log to `events` (server-side, from RPCs/functions and triggers; check-in rejections return their reason instead of raising so the event persists): signup, otp_fail, create_match, reserve, payment_init, payment_success, payment_fail, cancel, late_cancel, no_show, checkin_ok, checkin_reject, booking_timeout, organizer_cancel, rating, report, device_seen.

### 9.2 Risk score rules (points, rolling windows)
| Rule | Points |
|---|---|
| Booking timeout as organizer (never booked after threshold) | +30 each (90 days) |
| Organizer cancelled a confirmed match | +20 each (90 days) |
| ≥ 3 reports from distinct users (30 days) | +40 |
| Report reason `fake_match_fraud` or `asked_money_iban` confirmed by admin | +60 |
| ≥ 5 payment failures in 1 h (card testing) | +50 and payments blocked 24 h |
| ≥ 3 distinct cards in 24 h (by iyzico card token/bin+last4) | +30 |
| Device shared with a banned account | +100 |
| ≥ 3 check-in GPS rejections (30 days) | +20 |
| Account age < 24 h and creates a match | +10 |
| No-show rate > 30 % with ≥ 5 seats | +20 |

- score ≥ 60 → `is_on_hold`: cannot create or reserve; the user gets "Hesabın incelemede"; appears in Yönetim → Hesap.
- score ≥ 100 → `is_banned` pending review; their upcoming matches are cancelled + refunded (no strike), their seats elsewhere refunded, no chat.
- The score never lifts a hold by itself. An admin clears it (Yönetim → Hesap → "Askıyı kaldır"); only events after `risk_scores.cleared_at` count from then on. A device link counts again only if it appeared after the review.
- Computed (`compute_risk`) when a relevant event is logged or a report about the user changes, and nightly. Card-testing / distinct-card rules wait for payments (Phase 4).
- Reports from players are reviewed in Yönetim → Bildirim: "Doğru, işlem yap" (`actioned`) or "Yok say". A report can be filed from a chat message (long-press); the message is quoted.
- Rating rings: if two users rate each other 5★ ≥ 3 times and < 2 other raters, their mutual ratings are excluded from averages.

### 9.3 Limits
- Max 3 held seats per user at once. Max 5 payment attempts per hour.
- OTP: 5 SMS per phone per day; 10 per IP per hour.
- Reports: 10 per user per day (player + pitch reports together).

### 9.4 Reports and blocks
ReportUser sheet reasons: Maça gelmedi · Sahte maç veya dolandırıcılık · Para ya da IBAN istedi · Kaba veya tehditkâr davranış · Diğer. Optional text, optional block. Blocking hides each other's matches and prevents joining each other's matches.

---

## 10. Notifications (push + in-app list)

| Trigger | To | Text (tr) |
|---|---|---|
| threshold reached, partner | all | "Maç onaylandı · {pitch} {day} {time}" |
| threshold reached, non-partner | organizer | "Rezervasyon zamanı · Sahayı aramak için {mm} dk'n var" |
| booking confirmed | all | "Maç onaylandı" |
| 1 seat left | followers of the pitch/crew members | "{pitch}'da 1 yer kaldı" |
| match cancelled | all | "Maç iptal edildi · 15 ₺ iade edilecek" |
| organizer changed date/time | players already in | "Maç saati değişti · {pitch} · yeni saat {dd.mm hh:mm}. Uymuyorsa cezasız ayrılabilirsin (son: {join_deadline})." |
| 1 h before | participants | "Maçına 1 saat kaldı · 200 ₺ nakit getirmeyi unutma" |
| check-in open | participants | "Check-in açıldı" |
| played | participants | "Maç nasıldı? Takımını puanla" |
| refund done | user | "15 ₺ iade edildi" |
| added to crew | user | "{name} seni ekibe ekledi" |
| new match at a favorite pitch / by a favorite crew's owner | user (max 1 per hour) | "Favorilerinde yeni maç · {pitch} · {dd.mm hh:mm}" |
| Monday 19:00, no seat this week (§7.9) | user | "Bu hafta şehrinde {n} maç var · {day} {hh:mm} · {pitch} · {k} yer boş" |
| card overall moved after ratings (§7.9) | user | "Kartın yükseldi: {a} → {b}" / "Kartın güncellendi: {a} → {b}" |
| an owner's own match is confirmed / doesn't fill (10n, 0070) | the owner who opened it | "Maçın kesinleşti · {dd.mm hh:mm} · {field} · {n} oyuncu geliyor." / "Maçın dolmadı …" |
| a posted hour is booked (10l) | pitch's owners | "Sahada'dan rezervasyon · {field} · {dd.mm hh:mm} · {name}" |
| a booked hour returns (cancelled, not filled) | pitch's owners | "Saat tekrar boş" |
| 09:00 daily, matches today at the pitch | pitch's owners | "Bugün Sahada'dan {n} maç" |
| Monday 10:00, partner with no hours for 7 days | pitch's owners | "Bu haftanın boş saatlerini aç" |
| a new claim on my pitch | Sahip | "Yeni yönetici isteği" |
| my claim approved with prepared hours/matches | owner | "Hazırladıkların yayında · {n} boş saat ve {m} maç artık oyunculara açık" |
| 2 strikes in 30 days | user | "Maçlara katılımın 7 gün durdu" |

Delivery (0036): every row also goes to the user's phones through the Expo push service (pg_net,
sent after commit; tapping opens the same screen as the in-app row). Ayarlar → Bildirimler:
"Maç hatırlatmaları" off skips the pushes for 1 h and 10 min before, "Yakındaki yeni maçlar"
off skips favorites, 1 seat left and the Monday digest; the in-app list always gets the row. 1 h before, 10 min before
(`checkin_push_minutes_before`, type `checkin_open`) and 1 seat left are sent once per match; reminders run every
minute (pg_cron `sahada-reminders`, 0056). "1 seat left" goes to the favorites audience (favorite pitch
or favorite crew's owner), not to people already in the match. Refund-done waits on payments.

---

## 11. Screens (see `design/screens/*.png` and `design/html/*.html`)

Auth: Splash, Welcome, PhoneEntry, OtpVerify, ProfileSetup, Permissions
Explore: Main (list), MapView, Filters (sheet), MatchDetail
Payment: Checkout, PaymentCard (iyzico hosted form in reality), Payment3DS, PaymentSuccess, PaymentFailed, CancelSeat (sheet)
Social: MyMatches, Notifications, Favoriler (club, favorite pitches, crews), MatchChat, CheckIn, RateMatch
Organizer: CreateMatch, PitchPicker, MatchPublished, BookingWindow, OrganizerManage
Account: Profile, Settings, PaymentHistory, ReportUser (sheet)

Note: in production the card form is iyzico's hosted page inside the WebView. The PaymentCard mockup shows what it roughly looks like; do not build our own card form.

---

## 12. Out of scope for v1
Pitch owner web panel and owner-published slots · paying the pitch fee in app · in-app chat (use a WhatsApp group link field on the match) · guest seats · lunch/coffee groups · other cities · English UI.
