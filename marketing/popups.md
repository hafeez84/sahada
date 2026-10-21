# Prompts and modals (app + future site)

Sahada has no e-mail popups and shouldn't get any. The "popups" that matter are the system permission prompts, the store review sheet, and later a site banner. Checked against the code on 21 Oct.

## In the app today

| Prompt | Where / trigger | Verdict |
|---|---|---|
| Location | Sign-up step 3 (`(auth)/permissions.tsx`): an explainer card first ("Yakındaki maçları göstermek ve sahada check-in yapmak için. Konumun diğer oyunculara gösterilmez."), the system prompt only on tap; skippable | Good: pre-permission pattern, honest reason, skip allowed |
| Notifications | Same screen, same pattern ("Maç onaylanınca, yer açılınca ve maç saatinden önce haber veririz.") | Good. Gap below |
| Location again | Check-in screen asks if not granted | Good: in context, the moment the value is obvious |
| Store review | `lib/review.tsx`: system sheet once per device, an hour after the end of the first match I checked in to | Good and rule-safe (no custom pre-prompt, Apple 5.6.1) |

## Gaps (small, ranked)

1. **Second chance for notifications.** If a player skipped notifications at sign-up, the reminders that drive show-up never reach him. Add one in-context ask right after his first "Maça katıl": a bottom sheet "Maçtan 1 saat ve 10 dakika önce hatırlatalım mı?" [Hatırlat] [Şimdi değil]. Once only; if the OS already denied it, the button opens Settings. (~half a day.)
2. **Review timing vs. the ASO plan.** aso-audit.md says "after the first *rated* match"; the code fires after the first *attended* match. Either is fine; the rating screen is a better peak (he just picked Maçın oyuncusu). Move the trigger to "after I submit ratings" if the review rate is low after launch; don't change it blind.

## Site (when it exists)

- **Smart app banner** on every page (Apple's `apple-itunes-app` meta tag; for Android a small, dismissable bottom bar with the Play link). No interstitial: Google penalizes full-screen mobile overlays.
- **Match share pages** (`/m/<code>`): the page itself is the prompt: match card + "Uygulamada aç / İndir"; with app links set up, installed users never see it.
- No exit-intent, no newsletter popup, no cookie wall beyond what KVKK requires (no third-party ad cookies on the site keeps the consent notice minimal).
