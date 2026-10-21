# Website architecture (to build once the domain is final)

Type: small local business + directory hybrid. Goals, in order: (1) app installs from city pages and shared links, (2) search traffic from "[şehir] halı saha", (3) the legal and support pages the stores require.

## Page hierarchy

```
Ana sayfa (/)                              city picker + download buttons + live match count
├── Şehir sayfaları (/malatya, /samsun)     launch landing per city (copy: founder/landing-page.md)
├── Halı sahalar (/halisaha)                directory hub (programmatic-seo.md)
│   ├── /halisaha/malatya                    city pitch list + open matches
│   │   └── /halisaha/malatya/battalgazi     districts with ≥ 5 pitches
│   └── /saha/<slug>                         pitch page (index only with Sahada data)
├── Halı saha fiyatları (/halisaha-fiyatlari)
├── Rehber (/rehber)                         guides (content-strategy.md)
│   ├── /rehber/eksik-oyuncu-bulma
│   ├── /rehber/halisaha-formatlari
│   ├── /rehber/yeni-sehirde-futbol
│   └── /rehber/fair-play
├── Kaptanlar için (/kaptan)                 captain page: post your weekly game; Kurucu Kaptan
├── Saha sahipleri için (/saha-sahibi)       claim your pitch; partner pitch offer
├── Kupa (/kupa)                             Sahada Kupası pages per event
├── Basın (/basin)                           press kit (public-relations.md)
├── Destek (/destek)                         FAQ + contact (App Store "Support URL")
├── Hesap silme (/hesap-silme)               Google Play's web deletion URL
├── KVKK (/kvkk), Kullanım koşulları (/kosullar), Çerez (/cerez)
└── Paylaşım linkleri (/m/<code>, /match/<id>)   universal / app links; web fallback page
```

Every important page is within 2 clicks of the home page.

## Navigation

- **Header (4 items + CTA):** Halı sahalar · Fiyatlar · Kaptanlar için · Saha sahipleri için · [Uygulamayı indir]
- **Footer:** Şehirler (Malatya, Samsun, then all) · Rehber · Kupa · Basın · Destek · KVKK · Koşullar · Hesap silme · Instagram, TikTok
- **Breadcrumbs** on directory and guide pages: Ana sayfa › Halı sahalar › Malatya › [Saha]

## URL rules

Lowercase, Turkish letters transliterated in slugs (`yesilyurt`, `sampiyon-hali-saha`), no trailing slash, no IDs in public URLs except `/match/<id>` (app link compatibility), 301 for any rename, a 410 for closed pitches.

## Share links (the most important technical piece)

Match links (`/m/<code>`) must open the app when installed (iOS associated domains via `apple-app-site-association`, Android App Links via `assetlinks.json`) and otherwise show a web page: match summary, seats left, "Uygulamayı indir" with the store link and a deferred return to the match after install if possible. This is the referral loop's landing page.

## Internal linking

- City page ↔ its pitches ↔ districts; every pitch page links to its city and to 3 nearby pitches.
- Every guide links to the relevant city pages and the download CTA.
- Price roundup links to every city page.

## Build

Next.js on Vercel (or any static host) with ISR from Supabase public RPCs; the KVKK and terms texts already exist in the app (`src/legal/docs.ts`) and can be rendered from the same source to keep them identical.
