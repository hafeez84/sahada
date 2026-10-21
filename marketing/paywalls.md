# Sahada+ upgrade prompts (for 10g, not built)

Nothing to build now: the app is free and Sahada+ has no feature list yet. These are the rules for when it does, so the paywall doesn't hurt density.

## Hard rules

- **Never gate joining, creating a match, or check-in.** Density is the product; a paywall there shrinks every city.
- **Captains only.** Players never see an upgrade prompt.
- **After value, not before:** first prompt no earlier than the captain's 3rd played match he organized.
- **Store billing only** (StoreKit / Play Billing) so the GVK 20/B route works; no external payment link for Sahada+ (App Store rule 3.1.1).
- **One prompt per week max, 14-day cool-down after "Şimdi değil",** and never during match creation or in the hour before a match.

## Trigger points (pick when the features exist)

| Moment | Feature it sells | Prompt |
|---|---|---|
| After "Haftaya aynı saat?" for the 3rd time | Auto-repeat weekly match | "Her hafta aynı maçı otomatik kur. Sahada+ ile bir daha kurmana gerek yok." |
| A match is 2 seats short 3 h before start | Priority listing / waitlist auto-fill | "Maçın 2 kişi eksik. Sahada+ maçını Keşfet'te öne çıkarır." |
| A player with < 60% show-up rate joins | Applicant approval with history | "Katılım oranı düşük oyuncuları maça girmeden onayla." |

## Screen (feature-lock version)

```
[icon]  Sahada+ ile maçın dolsun
Geçen ay 3 maçında toplam 5 kişi eksik kaldı.     ← the captain's own data (show only if > 0)

• Haftalık maçın kendiliğinden kurulur
• Eksik kalan maçın Keşfet'te öne çıkar
• Kadroya girecek oyuncuyu sen onaylarsın

Bir kişi gelmezse 250 TL senden çıkar.             ← anchor from pricing-strategy.md
[ Yıllık 790 TL · ayda 66 TL ]  (selected)
[ Aylık 79 TL ]
[ Sahada+'ı başlat ]
Şimdi değil                                        ← always visible, same size as body text
Abonelik App Store/Google Play hesabından yönetilir; istediğin zaman iptal edilir.
```

All strings in `tr.ts`; accessibility labels on both buttons; "Şimdi değil" ≥ 44 pt.

## Metrics

Prompt shown → tapped → purchased, per trigger; 30-day cancel rate; and the guardrail: matches created per captain must not drop for captains who saw a prompt.
