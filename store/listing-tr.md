# Store listing — Türkçe (primary language)

Everything to paste into App Store Connect and Google Play Console. Character limits checked
(`store/check_listing.py`; Apple's keyword field is counted in bytes, Turkish letters take 2).
Screenshots are in `store/ios/` and `store/android/`, made with `store/make_screenshots.py` from the
iPhone 17 Pro Max simulator on local demo data (fictional players and a fictional pitch, "Kuzey Park";
the map shows real Malatya pitch pins without names). Updated 2026-10-20 after the ASO review
(`store/aso-audit.md`).

## App Store (iOS)

| Field | Value |
|---|---|
| Name (30) | Sahada: Halı Saha Maçı Bul |
| Subtitle (30) | Eksik oyuncu tamamla, ekip kur |
| Primary category | Spor (Sports) |
| Secondary category | Sosyal Ağ (Social Networking) |
| Keywords (100) | halısaha,futbol,futsal,rakip,turnuva,kadın,arkadaş,kadro,takım,spor,kaleci,maç,malatya,samsun |
| Support URL | needs the final domain, e.g. https://<domain>/destek (NOT sahada.app: that domain belongs to another company) |
| Marketing URL | optional, https://<domain> |
| Privacy policy URL | **required**: the KVKK Aydınlatma Metni on the final domain, e.g. https://<domain>/kvkk |
| Copyright | 2026 <your name or şahıs şirketi> |
| Age rating | answer "Yes" to user-generated content and messaging (reporting + blocking exist); no gambling, no unrestricted web. The app itself is 18+ (sign-up checks the birth year, 0052) |
| Price | Free, no in-app purchases (a service fee may come later as an external payment for a real-world service, guideline 3.1.3(e)) |
| App preview video | 15–30 s, app footage only (Apple rule): Keşfet → lobby → "Kadrodasın!" → squad filling, from the Reel 4 screen recordings |

**Promotional text (170)** (can change without a new build; use it for the launch city and events):

> Bu akşam yakınında halı saha maçı var mı? Haritada gör, iki dokunuşla kadroya gir; sahaya gelince otomatik işaretlenirsin. Katılmak ücretsiz.

**Description (4000):**

> Yeni bir şehre mi taşındın, ya da halı saha ekibin bu hafta eksik mi kaldı? Sahada ile yakınındaki halı saha maçlarını bul, boş yere dokun ve kadroya gir. Futbol oynamak için kalabalık bir arkadaş grubun olmasa da olur. Eksik oyuncunu tamamla, sahada yeni insanlarla tanış.
>
> YAKININDAKİ HALI SAHA MAÇLARI
> • Konumuna yakın açık maçları liste ya da harita üzerinde gör: saat, format (5'e 5, 6'ya 6, 7'ye 7), saha ve kişi başı saha payı.
> • Türkiye'deki halı sahalar haritada: sahaya dokun, puanını, telefonunu ve yol tarifini gör, istersen orada maç kur.
> • Maç lobisinde iki takımı yan yana gör: koyu ve açık forma, her oyuncunun kartı, yaşı ve mevkii.
>
> 1 DAKİKADA MAÇ KUR
> • Sahayı seç, tarih ve saati belirle, süreyi (60/90/120 dk) ve formatı seç.
> • Herkese açık ya da sadece linki paylaştığın kişilerin görebildiği özel maç; kadınlar maçı seçeneği.
> • Kaç kişide maçın onaylanacağına sen karar ver; yeterli oyuncu toplanınca herkese bildirim gider.
> • Linki WhatsApp grubuna at; eksik oyuncu yerleri Sahada'daki oyunculara da görünür.
>
> GELEN BELLİ, GELMEYEN BELLİ
> • Maçtan 1 saat ve 10 dakika önce hatırlatma gelir.
> • Sahaya gelince uygulamayı açman yeter: konumunla otomatik işaretlenirsin. Organizatör de "Geldi" diye işaretleyebilir.
> • Her oyuncunun katılım oranı ve fair play puanı görünür; organizatör güvenmediği oyuncuyu maç başlamadan çıkarabilir.
>
> OYUNCU KARTIN
> • Seviyene göre başlayan, takım arkadaşlarının puanlarıyla gelişen FIFA tarzı oyuncu kartı.
> • Maç sonunda hız, pas, şut ve fair play puanı ver, "Maçın oyuncusu"nu seç.
> • İyi anlaştığın kadroyu ekip olarak kaydet, aynı maçı haftaya tek dokunuşla tekrar kur.
>
> HALI SAHA TURNUVALARI
> • Şehrindeki Sahada Kupası turnuvalarını gör, ekibinle katıl.
>
> GÜVENLİ VE ADİL
> • Telefon numarasıyla, şifresiz giriş; her numaraya tek hesap. Numaran sadece katıldığın maçın organizatörüne görünür.
> • Kötü davranışı tek dokunuşla bildir, istemediğin kişiyi engelle.
> • Maç sohbeti sadece o maçın oyuncularına açık.
>
> ÜCRETSİZ
> Maç kurmak ve maçlara katılmak ücretsiz. Halı saha ücreti her zamanki gibi sahada nakit ödenir.
>
> Sahada 18 yaş ve üstü içindir.

## Google Play

| Field | Value |
|---|---|
| App name (30) | Sahada: Halı Saha Maçı Bul |
| Short description (80) | Yakınındaki halı saha maçlarını bul, eksik oyuncunu tamamla, gelenleri gör. |
| Full description (4000) | same text as the App Store description above |
| Category | Spor (Sports) |
| Tags | Futbol, Spor topluluğu |
| Contact e-mail | **required**: a support address on the final domain |
| Privacy policy URL | **required**, same as iOS |
| Content rating (IARC) | user interaction: yes (chat); shares location with other users: no (only distance), expected "12+ / PEGI 12" |
| Target audience | 18+ only (the app checks the birth year at sign-up) |
| Data safety | answers in `docs/STORE.md` |
| Feature graphic | `store/android/feature-graphic.png` (1024×500) |
| App icon | `store/android/icon-512.png` (512×512) |
| Promo video | YouTube link: Reel 4 (Play allows live action; keep the first 5 s understandable without sound) |

## Screenshot captions (same order on both stores, 8 = Play's maximum)

1. Yakınındaki halı saha maçlarını bul (Keşfet)
2. Boş yere dokun, kadroya gir (match lobby, a match with open seats)
3. Tüm halı sahalar haritada (map: pitch pins, count bubbles, a match card)
4. Maçını 1 dakikada kur (Maç kur, details step)
5. Gelen belli, gelmeyen belli (Maçı yönet: "Gelenler 3/10 geldi")
6. Oyuncu kartın her maçla gelişir (Kartım)
7. Aynı ekiple her hafta oyna (after the match: "Haftaya aynı saat?", save the crew)
8. Sahayı önceden tanı: puan, konum, iletişim (pitch page)

## Still needed before submitting
- The final domain + hosted KVKK / Kullanım Koşulları pages (privacy policy URL, support URL, Play contact e-mail).
- Lawyer-approved texts replacing the "Taslak" drafts.
- Reviewer test phone number with a fixed OTP (App Store "App Review Information", Play "App access").
- The app preview video (iOS) and promo video (Play), see the table rows above.
- Android screenshot 3 (map): re-capture on the Pixel 7 emulator once the Android Google Maps key is in the build; until then it is the iOS capture. The other 7 Play screenshots are native Android (21 Oct).
