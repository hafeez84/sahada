# ASO audit: Sahada: Halı Saha Maçı Bul

**Store:** App Store and Google Play (not published yet; audit of the submission set in `store/`)
**Audit date:** 2026-10-20
**Brand tier:** Challenger: new app, no ratings, nobody searches "Sahada" yet, so every keyword counts.
**Overall score before fixes:** 43/100 (D) · **after fixes:** 60/100 (C). Ratings score 0 until launch; without that dimension the listing went from 54 to 75 out of 100.

## Score card

| Dimension | Before | After | Key issue (before) | What changed |
|---|---|---|---|---|
| Title & subtitle (20%) | 6 | 8 | Keyword field repeated "eksik", "oyuncu", "takım", "saha" from the title and subtitle, and wasted bytes on "kiralama" (the app doesn't rent pitches) | New subtitle, keyword field rebuilt with no repeats, 98/100 bytes |
| Description (15%) | 5 | 8 | Wrong facts: QR check-in (removed), "16 yaş ve üstü" (the app is 18+), "numaran gösterilmez" (organizers see it); "futbol" never used | Rewritten from the current app; "halı saha" at 2.7% density |
| Visual assets (25%) | 5 | 8 | Screenshot 5 showed the removed QR code; 6 of 8 Play slots used; no preview video; captions without search words | 8 new screenshots from the current app, first caption carries "halı saha", 20 s app preview |
| Ratings & reviews (20%) | 0 | 0 | Not launched | Plan below |
| Metadata & freshness (10%) | 5 | 6 | Support and privacy links on sahada.app, another company's domain; target audience 16+ | Placeholders for the final domain, 18+; the domain itself is still open |
| Conversion signals (10%) | 6 | 6 | Free, no IAP; no social proof yet | Unchanged until real numbers exist |

## Top 3 quick wins (done)

1. **Keyword field.** Before: `halısaha,futbol,maç,oyuncu,eksik,takım,saha,kiralama,spor,arkadaş,kadro,forma,gol,ekip` (90 bytes, 4 words already in the title or subtitle). After: `halısaha,futbol,futsal,rakip,turnuva,kadın,arkadaş,kadro,takım,spor,kaleci,maç,malatya,samsun` (98/100 bytes). Apple indexes each word once across the title, subtitle and keyword field, so repeats are wasted; the city names catch "malatya halı saha" searches.
2. **Subtitle.** Before: "Eksik oyuncu bul, maça katıl" (28). After: "Eksik oyuncu tamamla, ekip kur" (30/30): uses all 30 characters and repeats nothing from the title ("Bul", "Maçı").
3. **Fix the false claims.** QR check-in, 16+ and "your number is never shown" were all wrong for the current app; a reviewer or a user who notices loses trust, and wrong age data can get the app rejected.

## Detailed findings

**Title:** "Sahada: Halı Saha Maçı Bul" (26/30). Kept: brand plus the main search phrase. Four spare characters aren't worth a less natural title.

**Description, first lines now:**
> Yeni bir şehre mi taşındın, ya da halı saha ekibin bu hafta eksik mi kaldı? Sahada ile yakınındaki halı saha maçlarını bul, boş yere dokun ve kadroya gir.

Google Play indexes the full description: "halı saha" 4 times (2.7%), "maç" family 19, "futbol" and "eksik oyuncu" added. New sections: the Türkiye-wide pitch map, location check-in and reminders, show-up rates, crews and repeat, tournaments, women's matches.

**Screenshots (both stores, same order):** 1 Keşfet, 2 lobby with open seats and "Maça katıl", 3 map with pins and bubbles, 4 Maç kur, 5 "Gelenler 3/10 geldi", 6 Kartım, 7 "Haftaya aynı saat?" and save the crew, 8 pitch page. The first three show the core job (find, join, map), since most visitors never scroll past the third.

**Preview video:** `store/preview/app-preview-6.9.mp4`, 886×1920, 20 s, H.264 30 fps, AAC stereo. App footage only, as Apple requires; Reel 4 (live action) goes to Google Play as the YouTube promo video instead.

**Icon and feature graphic:** gold shield with a pin, no text: distinctive on a dark grid. Feature graphic is fine; consider adding "Malatya ve Samsun'da" once the launch city is final.

## Keyword suggestions

| Keyword | Why | Where | Priority |
|---|---|---|---|
| halı saha / halısaha | The main search, both spellings | Title + keyword field | High |
| malatya, samsun | Local intent ("malatya halı saha") at launch | Keyword field, promo text | High |
| futbol, futsal | Broader football searches | Keyword field, description | High |
| eksik oyuncu | The captain's exact problem | Subtitle, description | High |
| rakip, turnuva | Teams looking for opponents and cups | Keyword field | Medium |
| kadın | Women's matches, a segment rivals ignore | Keyword field | Medium |
| kaleci | "Kaleci aranıyor" is a common post | Keyword field | Low |

Search volumes are unknown without a paid tool (AppTweak, Sensor Tower); validate after launch with Search Ads data.

## Ratings plan (from launch day)

- The system review prompt already exists (`ReviewPrompt`); keep it after a player's first **rated** match, never more than 3 times a year (Apple's limit), never with a reward.
- Answer every review in the first 90 days within 24 hours, in Turkish, signed by the founder.
- Target: 4.5+ average and 50 ratings in the first city by day 60.

## Still open

1. Final domain, then support, privacy and contact links (blocks submission).
2. Android screenshot 3 (map): the Android build has no Google Maps key yet, so the map can't render there and Play uses the iOS map capture. Without the key, Android users see no map at all: get the key before launch, then re-capture. The other 7 Play screenshots are native Android (21 Oct).
3. Custom product pages (Apple) per ad angle once ads run: "Yeni şehir" (newcomer), "Eksik var" (captain), "Kadınlar maçı".
4. Promotional text per launch city on launch day ("Malatya'da bu hafta 12 maç").

## Limitations

Without paid ASO tools this audit can't measure keyword search volume or difficulty, ranking positions, download estimates, or conversion rates; those come from App Store Connect and Play Console after launch.
