<!-- /founder:email-sequence · 2026-10-20 · input: Sahada has no email (phone sign-in). Adapt to an onboarding/activation sequence over push notifications and in-app messages for new players and captains (no marketing SMS without İYS). -->
# Sahada onboarding sequence (push + in-app)

Sahada collects no e-mail, so this is a push and in-app sequence. Pushes go only to players who allowed notifications; they respect the existing "Yakındaki yeni maçlar" switch in Ayarlar. Marketing SMS is out until İYS registration (launch plan, legal section).

## Strategy

- **Goal:** activate. Get a new player to check in at a first match within 7 days (metric #3 in `metrics-dashboard.md`), then a second within 14 days.
- **Trigger:** profile created. Captains (anyone who created a match) branch to messages 6 and 7.
- **Length:** 5 player messages over 10 days + 2 captain messages. Every message stops the moment its goal is met (joined, played, reposted).
- **Success:** 25% of new players check in at a match within 7 days by day 90; 40% play again within 14 days.

The critical flow it follows (from `mvp-scope.md`): sign in, open tonight's match, join, show up, share.

## Messages

Push titles stay under 40 characters and bodies under 110 so they fit on a lock screen without cutting off.

**1. Welcome (in-app card on Keşfet, immediately)**
- Title: "Hoş geldin! Yakınında [N] maç açık"
- Variant: "İlk maçın bu akşam olabilir"
- Body: "Haritada ya da listede bir maç seç, boş yere dokun, kadrodasın. Saha payı sahada nakit, uygulama ücretsiz."
- Button: "Maçları gör" → Keşfet list, sorted by soonest
- Stops when: the player joins a match.

**2. Quick win (push, day 1 at 18:30, if no match joined)**
- Title: "Bu akşam [semt]'te 2 yer kaldı"
- Variant: "[saat] maçında yerin hazır"
- Body: "[Saha] · [saat] · [format]. Kadroda [X] kişi var, sen gelirsen maç onaylanıyor."
- Tap → that match's lobby (the soonest open match within 10 km that needs 1 to 3 players)
- Stops when: joined. Skips if no such match exists (never send an empty promise).

**3. Core feature: the card (in-app, day 3, after the player's first sign-in that day)**
- Title: "Kartın hazır: [overall] [pozisyon]"
- Variant: "Sahada kartın nasıl yükselir?"
- Body: "Her maçtan sonra takım arkadaşların hızını, pasını, şutunu puanlar. İlk maçında kartın hareket etmeye başlar."
- Button: "Bir maça katıl" → Keşfet
- P.S. line: "Kartını ekibine göstermek için paylaş."

**4. Social proof (push, day 5 at 19:00, if still no match)**
- Title: "Bu hafta [şehir]'de [N] maç oynandı"
- Variant: "[N] kişi bu hafta sahadaydı"
- Body: "Çoğu tanımadığı insanlarla geldi, ekibiyle döndü. Bu akşam [M] maç açık."
- Tap → Keşfet. Only sent when N is 5 or more (a small number hurts more than it helps).

**5. Need help? (in-app, day 7, if still no match)**
- Title: "Maç bulamadın mı?"
- Variant: "Sana uygun maç yok mu?"
- Body: "Bir şeyi eksik bulduysan yaz: saat mi, seviye mi, mesafe mi? Ya da kendi maçını kur, linki grubuna at."
- Buttons: "Maç kur" → Maç kur; secondary text link "Bize yaz" → the report screen with category "Öneri"
- P.S. line: "Cevaplarını kurucu okuyor."

**After a first match (push, day after the match at 12:00): rate and repeat**
- Title: "Dünkü maç nasıldı?"
- Variant: "Takım arkadaşlarını puanla"
- Body: "Puanla, kartların güncellensin. Aynı ekiple yine oynamak istersen ekibi kaydet."
- Tap → the rating screen. Second goal: a second match within 14 days.

**6. Captain: first match published (in-app, right after publishing)**
- Title: "Maçın yayında. Şimdi paylaş"
- Variant: "Linki grubuna at, yerler dolsun"
- Body: "WhatsApp grubundakiler linkten iki dokunuşla katılır; boş kalan yerler Sahada'daki oyunculara görünür."
- Button: "WhatsApp'ta paylaş" → the share sheet with the match link

**7. Captain: day after the match (push, 10:00)**
- Title: "Haftaya aynı saat?"
- Variant: "Maçını tekrar kur, 10 saniye"
- Body: "[Saha] · [gün] [saat], aynı format ve fiyat. Geçen haftaki kadrodan [X] kişi geldi."
- Tap → "Tekrar kur" with everything pre-filled (built in `rate_crew_repeat`)
- Stops when: the match is reposted.

## Technical setup

- **Tool:** the app's own pipeline: the `notifications` table, pg_cron jobs and Expo push (already used for the 1 h and 10 min reminders). Cost: none beyond Supabase. iOS delivery needs the Apple Developer account; Android needs the Firebase project (both on the todo list).
- **Segments to track:** sign-up date, city, joined a match (yes/no), checked in (yes/no), created a match (yes/no), push allowed, the "Bizi nereden duydun?" answer.
- **Consent:** push is opt-in on iOS and Android 13+; "Yakındaki yeni maçlar" in Ayarlar turns messages 2 and 4 off; transactional reminders follow "Maç hatırlatmaları". Push isn't reported to İYS, but KVKK still needs the notice to mention it. No marketing SMS until İYS.
- **From:** "Sahada" (the app name is shown by the OS). Messages 5 and the P.S. lines speak as the founder, because a person answering builds trust in a small city.

## Targets

| Metric | Target | Source | If below |
|---|---|---|---|
| Push open (tap) rate | 8% | Estimate; no current Turkish benchmark found | Test the title variant; send closer to 18:00 to 19:00 |
| Seat joined within 24 h of message 2 | 10% of recipients | Estimate | Only send matches within 5 km; show the seats left |
| Players who turn off "Yakındaki yeni maçlar" | under 3% a month | Estimate | Cut message 4; never send more than 2 pushes a week outside reminders |
| First match within 7 days | 25% by day 90 | `metrics-dashboard.md` | Rewrite message 2; add a seeded "yeni gelenler maçı" each week |

Taps are the reliable signal; "delivered" says nothing about attention.
