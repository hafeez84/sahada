# Store listing — Türkçe (primary language)

Everything to paste into App Store Connect and Google Play Console. Character limits checked
(`store/check_listing.py`). Screenshots are in `store/ios/` and `store/android/`, made with
`store/make_screenshots.py` from the simulator on local seed data (fictional players).
"Sahada" is still the working name — re-check trademark before the first public release.

## App Store (iOS)

| Field | Value |
|---|---|
| Name (30) | Sahada: Halı Saha Maçı Bul |
| Subtitle (30) | Eksik oyuncu bul, maça katıl |
| Primary category | Spor (Sports) |
| Secondary category | Sosyal Ağ (Social Networking) |
| Keywords (100) | halısaha,futbol,maç,oyuncu,eksik,takım,saha,kiralama,spor,arkadaş,kadro,forma,gol,ekip |
| Support URL | needs the domain (Phase 0) — e.g. https://sahada.app/destek |
| Marketing URL | optional — https://sahada.app |
| Privacy policy URL | **required** — the KVKK Aydınlatma Metni on the domain, e.g. https://sahada.app/kvkk |
| Copyright | 2026 <your name or şahıs şirketi> |
| Age rating | answer "Yes" to user-generated content and messaging (reporting + blocking exist); no gambling, no unrestricted web → expected 12+ |
| Price | Free, no in-app purchases (service fee comes later as an external payment for a real-world service, guideline 3.1.3(e)) |

**Promotional text (170)** — can change without a new build:

> Şehrinde halı saha maçı mı arıyorsun? Yakınındaki maçları gör, takımını seç, sahada tanış. Maç kurmak ve katılmak şimdilik tamamen ücretsiz.

**Description (4000):**

> Yeni bir şehre mi taşındın, ya da halı saha ekibin bu hafta eksik mi kaldı? Sahada, yakınındaki halı saha maçlarını bulmanı, eksik oyuncu tamamlamanı ve sahada yeni insanlarla tanışmanı sağlar.
>
> MAÇ BUL, TAKIMINI SEÇ
> • Yakınındaki maçları liste ya da harita üzerinde gör: saat, format (5'e 5, 6'ya 6, 7'ye 7), saha ve kişi başı saha payı.
> • Maç sayfasında iki takımı yan yana gör: koyu ve açık forma, her oyuncunun yaşı ve mevkii.
> • Boş bir yere dokun, o takıma katıl. Arkadaşınla aynı takımda olmak için yer değiştir.
>
> 1 DAKİKADA MAÇ KUR
> • Sahayı seç, tarih ve saati belirle, süreyi (60/90/120 dk) ve formatı seç.
> • Herkese açık ya da sadece linki paylaştığın kişilerin görebildiği özel maç.
> • Oyunculara not bırak: "Topu getirin", "10 dk önce gelin".
> • Kaç kişide maçın onaylanacağına sen karar ver; yeterli oyuncu toplanınca herkes haberdar olur.
>
> SAHADA KOLAY GİRİŞ
> • Maç günü organizatörün telefonundaki kodu okut ya da konumla giriş yap.
> • Organizatör kimin geldiğini ve saha payını kimin ödediğini tek ekranda görür.
>
> OYUNCU KARTIN
> • Seviyene göre başlayan, takım arkadaşlarının puanlarıyla gelişen oyuncu kartı.
> • Maç sonunda fair-play puanı ver, "Maçın oyuncusu"nu seç.
> • Diğer oyuncuların profilinde maç sayısını, organize ettiği maçları ve MVP sayısını gör.
>
> GÜVENLİ VE ADİL
> • Telefon numarasıyla giriş; her numaraya tek hesap. Numaran diğer oyunculara gösterilmez.
> • Kötü davranışı tek dokunuşla bildir, istemediğin kişiyi engelle.
> • Maç sohbeti sadece o maçın oyuncularına açık.
>
> ÜCRETSİZ
> Maç kurmak ve maçlara katılmak şimdilik ücretsiz. Saha ücreti her zamanki gibi sahada nakit ödenir.
>
> Sahada 16 yaş ve üstü içindir.

## Google Play

| Field | Value |
|---|---|
| App name (30) | Sahada: Halı Saha Maçı Bul |
| Short description (80) | Yakınındaki halı saha maçlarını bul, takımını seç, sahada yeni insanlarla tanış. |
| Full description (4000) | same text as the App Store description above |
| Category | Spor (Sports) |
| Tags | Futbol, Spor topluluğu |
| Contact e-mail | **required** — a support address |
| Privacy policy URL | **required** — same as iOS |
| Content rating (IARC) | user interaction: yes (chat); shares location with other users: no (only distance); → expected "12+ / PEGI 12" |
| Target audience | 16+ (do not select under-13 groups) |
| Data safety | answers in `docs/STORE.md` |
| Feature graphic | `store/android/feature-graphic.png` (1024×500) |
| App icon | `store/android/icon-512.png` (512×512) |

## Screenshot captions (same order on both stores)

1. Şehrindeki maçları bul — Keşfet
2. Takımını seç, sahaya çık — match page with the two sides
3. Maçını 1 dakikada kur — Maç oluştur
4. Oyuncu kartın her maçla gelişir — player profile
5. Kim geldi, tek ekranda gör — Maçı yönet (check-in code)
6. Yakınındaki sahalar haritada — map

## Still needed before submitting
- Domain + hosted KVKK / Kullanım Koşulları pages (privacy policy URL, support URL).
- Lawyer-approved texts replacing the "Taslak" drafts.
- Reviewer test phone number with a fixed OTP (App Store "App Review Information", Play "App access").
- Final app name after the trademark check (changes name, title and the first caption).
