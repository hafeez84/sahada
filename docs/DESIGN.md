# Sahada — Design System & Screen Inventory

**Current direction (approved 2026-10-10): FIFA Ultimate Team style.** Canvas with every screen
(dark + light), splash, intro and motion studies: https://claude.ai/artifact/8hn8NJJfAuN67SHtd6nKry.
Sources with exact values: `design/fifa/<Screen>.dc.html` (dark) and `<Screen>Light.dc.html`.
Sections below this block describe the previous look; where they disagree, `design/fifa` and
`src/theme/tokens.ts` win.

- **Shapes:** no rounded cards. `AngledBox` (`src/components/Angled.tsx`) draws the cut as an SVG
  polygon: `panel` (cards, tiles), `button` (buttons, chips, inputs, step bars), `icon` (icon buttons),
  `card` (FUT card / badges / lobby slots), `hex`, `shield`, `tab` (tab bar).
- **Type:** Barlow Condensed 800 Italic for titles and buttons (`hero`, `h1`, `h1Sm`, `button`),
  800 for numbers/chips (`condensed`, `chip`), 700 letter-spaced `kicker` above titles; Barlow body.
  Uppercase is done in JS (`upperTR`) so "i" becomes "İ".
- **Colour:** main colour volt green `accentFill` #C6F23A → #9BD11A with dark ink (text: #C6F23A on
  dark, #4C6400 on light) = primary action, hero tiles, open slots; gold `#F6DB8C` (light: `#7A5710` as
  text) = selection, kickers, icon buttons; teal `success` (#3DD6E0 / #0F6E78) = confirmed, arrived;
  red `danger` (#FF7A66 / #B3261E) = errors, destructive. Panels are translucent over the ground
  with a thin gold `line`.
- **Grounds** (`Screen backdrop=`): `tactics` dot grid (default, most screens) · `lines` pitch
  markings (Kartım, Oyuncu profili, Maç sonu/MVP, intro) · `night` floodlights (Hoş geldin, splash,
  lobby, maç günü/check-in, maç onaylandı, maç kuruldu).
- **Theme:** Ayarlar → Görünüm Koyu / Açık / Sistem (`src/lib/theme.ts`, OS override + SecureStore).
- **Motion** (design/fifa/Motion*.dc.html): join fly-in 700 ms + gold flash + haptic; confirmed stamp
  520 ms + shake 360 ms + confetti; check-in ring 700 ms + tick 420 ms; MVP shake 600 ms → flip 700 ms
  → rays; reduce-motion shows the end state.

---

Direction: FireVibe "Running Tracker" (Strava-like), adapted. Dark, athletic,
data-forward. Coral = action and live progress, nothing else. Green = trust and
confirmation, always with a text label.

Reference screens: `design/screens/<Screen>.png` (images, 390×844 @2x) and
`design/html/<Screen>.html` (same screens as plain HTML with inline CSS — exact spacing,
copy and hierarchy). Gallery: `design/html/index.html`. Canvas with all screens: https://claude.ai/artifact/5H9pTLvymEZLXJSMzbW2WC

---

## 1. Tokens → `apps/mobile/src/theme/tokens.ts`

```ts
export const colors = {
  bg:        '#0D0D0F', // app background ("Gece")
  surface:   '#17171B', // cards, inputs ("Kart")
  surface2:  '#202026', // nested blocks, stat tiles, icon tiles
  sheet:     '#141418', // bottom sheets
  tabBar:    '#111114', // tab bar + sticky bottom bars
  border:    '#2A2A31',
  borderStrong: '#3A3A42',
  divider:   '#222228',
  text:      '#F4F3F0', // primary text ("Kireç")
  textMuted: '#A3A2A8', // secondary text (passes 4.5:1 on bg and surface)
  accent:    '#FF5733', // coral ("Mercan") — CTAs, progress, active tab
  onAccent:  '#0D0D0F', // text/icons on coral (white on coral fails contrast)
  success:   '#3DDC97', // confirmed, verified, arrived, refunds ("Çim yeşili")
  successBg: '#13201A', // green info boxes
  overlay:   'rgba(0,0,0,0.55)', // behind sheets
  avatar:    ['#2A2A31', '#34343C'], // alternate for initials avatars
};

export const fonts = {
  display: 'BarlowCondensed_700Bold', // headings, big numbers, times — UPPERCASE for H1
  displaySemi: 'BarlowCondensed_600SemiBold',
  body: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodySemi: 'Barlow_600SemiBold',
  bodyBold: 'Barlow_700Bold',
};

export const type = {
  h1:        { fontFamily: fonts.display, fontSize: 36, lineHeight: 36, textTransform: 'uppercase' },
  hero:      { fontFamily: fonts.display, fontSize: 50, lineHeight: 51, textTransform: 'uppercase' },
  cardTime:  { fontFamily: fonts.display, fontSize: 26, lineHeight: 26, textTransform: 'uppercase' },
  bigNumber: { fontFamily: fonts.display, fontSize: 52, lineHeight: 52 },
  price:     { fontFamily: fonts.display, fontSize: 24, lineHeight: 24 },
  title:     { fontFamily: fonts.bodyBold, fontSize: 17 },
  body:      { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodySemi:  { fontFamily: fonts.bodySemi, fontSize: 15 },
  small:     { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  label:     { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' }, // section labels, muted
  tab:       { fontFamily: fonts.bodyBold, fontSize: 11 },
};

export const radii = { sm: 10, md: 12, lg: 14, card: 16, xl: 20, sheet: 24, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 }; // screen side padding = 20 (24 on auth screens)
export const sizes = { touch: 44, cta: 54, input: 52, chip: 34, tabBar: 84, avatarSm: 30, avatarMd: 38, avatarLg: 44 };
```

---

## 2. Components → `apps/mobile/src/components/`

| Component | Spec (from mockups) |
|---|---|
| `Button` | variants: `primary` (accent bg, onAccent text, h54, r14, 17 bold), `secondary` (surface bg, borderStrong 1px, text), `light` (text bg #F4F3F0, dark text — used for "Rezervasyonu yaptım", "Puanları gönder", "Yerimi koru"), `outlineAccent` (destructive-ish: accent border+text), `ghost` (text link). Optional left icon. Loading state with spinner. |
| `IconButton` | 44×44 circle, surface bg, border 1px. Back/close/share/bell. |
| `Chip` | h34 r17. selected = accent bg + onAccent bold; else surface + border. `aria-pressed`/accessibilityState.selected. |
| `StatusChip` | h28 r14 outline. green "Onaylandı"/"Geldi"/"Ödendi" (check icon), accent "Toplanıyor 11/14", muted "İade edildi". |
| `Segmented` | container surface r14 p4; items h40; selected accent. |
| `Card` | surface bg, border 1px, r16, padding 16. |
| `ProgressBar` | h6 (h8 on MatchDetail) track #2A2A31, fill accent (green when confirmed). Optional threshold tick (2px white marker at min/capacity). |
| `Avatar` | initials, circle, alternate bg colors; organizer avatar = accent bg. Stacked mode with −8 overlap and 2px border in surface color. |
| `Switch` | 50×30 track (accent on / #3A3A42 off), 24px thumb #F4F3F0. accessibilityRole="switch". |
| `Sheet` | bottom sheet: sheet bg, r24 top, handle 40×5, overlay 0.55. Used for Filters, CancelSeat, ReportUser. |
| `TabBar` | Floating liquid-glass capsule (h64, inset 16, above the home indicator): Keşfet (compass), Maçlarım (calendar), center football (Maç oluştur), Favoriler (heart), Profil (user). Active = accent; a small ball hops to the active tab. Tab screens reserve `sizes.tabBar` at the bottom. |
| `MatchCard` | time (cardTime) · pitch + format · meta row (clock icon, deadline, distance, partner/phone) · price right (price + "+15 ₺ hizmet") · progress with "Onay için N kişi daha" (accent) + "11/14" · avatars + "Katıl" pill. |
| `StickyBottomBar` | tabBar bg, top divider, padding 12/20/28 (+ safe area). Holds the primary CTA. |
| `InfoRow` | icon (muted) + text + optional right link. |
| `OtpInput` | 6 boxes h60 r12; focused box accent 2px border with caret; hidden TextInput with `textContentType="oneTimeCode"` / `autoComplete="sms-otp"`. |
| `PitchLinesBackground`, `TurfBackground` | SVG backgrounds (see mockups BgPitch / BgTurf) via react-native-svg. |
| `Logo` | pin mark (see §4) + optional "SAHADA" wordmark. |

Icons: lucide-react-native, size 16–22, strokeWidth 2. Map lucide names: compass, calendar, users, user, plus, map-pin, clock, bell, search, sliders-horizontal, share, shield-check, phone, check, x, credit-card, banknote, lock, repeat, map, camera, info, rotate-ccw (refund), flag, copy, log-out, trash-2, file-text, qr-code, more-vertical, star, chevron-left, chevron-right.

---

## 3. Screen inventory → routes (implemented in `apps/mobile/src/app/`)

| Screen (PNG/HTML name) | Route file | URL |
|---|---|---|
| Splash | `index.tsx` | `/` (Phase 2: redirect by session) |
| Welcome | `(auth)/welcome.tsx` | `/welcome` |
| PhoneEntry | `(auth)/phone.tsx` | `/phone` |
| OtpVerify | `(auth)/otp.tsx` | `/otp` |
| ProfileSetup | `(auth)/profile-setup.tsx` | `/profile-setup` |
| Permissions | `(auth)/permissions.tsx` | `/permissions` |
| Main | `(tabs)/explore.tsx` | `/explore` |
| MapView | `(tabs)/map.tsx` (+ `map.web.tsx` fallback) | `/map` |
| MyMatches | `(tabs)/matches.tsx` | `/matches` |
| Favoriler | `(tabs)/favorites.tsx` | `/favorites` |
| MatchChat | `match/[id]/chat.tsx` | `/match/[id]/chat` |
| Profile | `(tabs)/profile.tsx` | `/profile` |
| Filters | `filters.tsx` (sheet) | `/filters` |
| Notifications | `notifications.tsx` | `/notifications` |
| MatchDetail | `match/[id]/index.tsx` | `/match/:id` |
| Checkout | `match/[id]/checkout.tsx` | `/match/:id/checkout` |
| CancelSeat | `match/[id]/cancel.tsx` (sheet) | `/match/:id/cancel` |
| CheckIn | `match/[id]/checkin.tsx` | `/match/:id/checkin` |
| RateMatch | `match/[id]/rate.tsx` | `/match/:id/rate` |
| BookingWindow | `match/[id]/booking.tsx` | `/match/:id/booking` |
| OrganizerManage | `match/[id]/manage.tsx` | `/match/:id/manage` |
| PaymentCard + Payment3DS | `payment/[paymentId].tsx` | `/payment/:id` — Phase 4 puts the iyzico WebView here |
| PaymentSuccess | `payment/success.tsx` | `/payment/success` |
| PaymentFailed | `payment/failed.tsx` | `/payment/failed` |
| CreateMatch | `create/index.tsx` | `/create` |
| PitchPicker | `create/pitch.tsx` | `/create/pitch` |
| MatchPublished | `create/published.tsx` | `/create/published` |
| Settings | `settings/index.tsx` | `/settings` |
| PaymentHistory | `settings/payments.tsx` | `/settings/payments` |
| ReportUser | `report/[userId].tsx` (sheet) | `/report/:userId` |
| (dev) Component gallery | `dev/components.tsx` | `/dev/components` |

## 4. Logo

Mark: map pin (coral) containing a pitch centre circle + halfway line + centre dot (dark).
SVG (viewBox 0 0 64 64):
```svg
<path d="M32 3C19.3 3 9 13.1 9 25.6 9 42.4 32 61 32 61s23-18.6 23-35.4C55 13.1 44.7 3 32 3z" fill="#FF5733"/>
<circle cx="32" cy="25" r="10" fill="none" stroke="#0D0D0F" stroke-width="3.5"/>
<path d="M17 25h30" stroke="#0D0D0F" stroke-width="3.5" stroke-linecap="round"/>
<circle cx="32" cy="25" r="2.5" fill="#0D0D0F"/>
```
Variants: on coral tile (dark pin, coral lines), on light tile (dark pin, light lines).
Wordmark: "SAHADA", Barlow Condensed 700, letter-spacing 3–4.
App icon: mark on #17171B, 1024×1024, rounded by the OS (export PNG without corner radius).
Splash (expo-splash-screen): bg #0D0D0F, mark centered.

---

## 5. Copy conventions (Turkish)
- Money: "15 ₺", "2.800 ₺" (dot thousands, no decimals when whole). Use `Intl.NumberFormat('tr-TR')`.
- Dates: "Bugün 20:00", "Yarın 21:00", "Perşembe 21:00", "1 Ekim". Use `date-fns` with `tr` locale.
- Formats: "5'e 5", "6'ya 6", "7'ye 7", "8'e 8".
- Names on public surfaces: "Mert K."
- Tone: short, friendly, "sen" form.
