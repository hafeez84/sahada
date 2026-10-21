# In-app copy review

Voice (from `.agents/product-marketing.md`): a teammate, short sentences, informal "sen", numbers over adjectives. The app's copy already follows it; this review fixed the lines that claimed more than the app does and tightened the share message.

## Changed (in `apps/mobile/src/i18n/tr.ts`, 21 Oct)

| Where | Before | After | Why |
|---|---|---|---|
| Intro slide 3 body | "Zamanında gel, fair oyna: güvenilir oyuncular maçlara daha kolay girer." | "Zamanında gel, fair oyna: katılım oranın ve fair play puanın profilinde görünür." | No feature gives reliable players priority; the new line says what actually happens |
| Welcome point 2 | "Eksik oyuncunu dakikalar içinde bul" | "Eksik oyuncunu yakındaki oyunculardan tamamla" | "Dakikalar içinde" is unproven in a new city |
| Invite message (WhatsApp/SMS) | "Halı saha maçına gel! {saha} · {zaman}. Yerini buradan ayırt: {link}" | "Halı saha maçına gel! {saha} · {zaman}, {N} yer kaldı. Yerini buradan ayır: {link}" | Scarcity that's true makes the link worth tapping; "ayır" is the standard form |

## Kept (already strong)

- Brand line: "Maçını bul. Ekibini kur." and "Sahada tanışırsın".
- Welcome: "Şehirde tanıdığın yok mu? / Sahada tanışırsın." (newcomer hook, matches Reel 4).
- Empty Keşfet: "İlk düdük senden · İlk maçı sen kur" (turns the empty city into an action).
- Push: "Maçına 10 dakika kaldı · Sahadaysan uygulamayı aç, girişin otomatik yapılsın."

## Must fix before launch (blocked on the domain)

- **Share links use `https://sahada.app/m/<code>`** (`src/components/InviteSheet.tsx`). sahada.app belongs to another company, so every shared match link today opens someone else's site. Replace with the final domain and set up universal / app links (`site-architecture.md`).

## Suggestions for later copy work

- Empty "Maçlarım": "Yaklaşan maçın yok." → add the nearest open match as a one-tap card instead of only text.
- Notification permission ask (in context, after the first join): "Maçtan 1 saat ve 10 dakika önce hatırlatalım mı?" (explains the value before the system prompt).
- After a no-show (private note): "Dünkü maça gelmedin. Gelemeyeceksen maçtan 24 saat önce yerinden vazgeçebilirsin; katılım oranın korunur."
