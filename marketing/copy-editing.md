# Copy edit: store listing + landing page (21 Oct)

Seven-sweep pass on `store/listing-tr.md` and `founder/landing-page.md`, checked against the current app (SPEC §near-me: 25 km list radius; Keşfet has a level filter; join is two taps).

## Edits made

| File | Before | After | Sweep |
|---|---|---|---|
| landing | "Şehre yeni geldiysen de, ekibin eksikse de: hepsi Sahada'da." | "Şehre yeni geldiysen ya da ekibin eksikse, maçını burada bulursun." | AI tell ("whether X or Y" + colon reveal) |
| landing | "Maç bulmak, kadro tamamlamak, gelenleri görmek: tek yerde." | "Maçı bul, kadroyu tamamla, geleni gör." | Colon reveal; verbs over nouns |
| landing | "Bir dakikadan kısa sürede maçını seçersin." | removed | Prove it (no data) |
| landing | "Kartın her maçla yükselir." | "Kartın her maçla güncellenir." | Accuracy: ratings can lower the card |
| landing | "Maçlar format ve seviyeye göre açılır" | "…açılır, Keşfet'te seviyeye göre süzersin" | Specific: names the filter that exists |
| landing | "Ücretsiz. Kredi kartı yok, şifre yok." | "Ücretsiz. Telefon numaranla, şifresiz gir." | Negation list → what happens |
| listing | "…arkadaş grubuna ihtiyacın yok: eksik oyuncunu tamamla…" | "…arkadaş grubun olmasa da olur. Eksik oyuncunu tamamla…" | Negation + colon reveal; "futbol" kept for Play indexing |

`store/check_listing.py` passes after the edits (description 2098/4000).

## Checked and kept

- "1 DAKİKADA MAÇ KUR": the form is three steps; time it on a real phone before launch, change to "Birkaç adımda" if it takes longer.
- "iki dokunuşla kadroya gir": match card → "Maça katıl" (true while joining is free; with the seat fee it becomes three taps plus checkout).
- "Gelen belli, gelmeyen belli": strongest line on both pages; keep it as the reliability section title everywhere.

## Expert-panel score (landing page)

| Panel member | Score | Note |
|---|---|---|
| Conversion copywriter | 8 | Hero matches ads ("bu akşam maç var"); final CTA now has a real risk reversal |
| Newcomer persona (Emir) | 7 | Wants to see someone like him: add a student quote once one exists |
| Skeptic | 6 | No proof yet beyond 4,338 pitches; the live open-match count is the fix (don't launch a city page showing 0) |
| Brand | 8 | Voice consistent, informal "sen" throughout |
