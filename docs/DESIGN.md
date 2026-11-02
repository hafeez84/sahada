# Sahada — Design System & Screen Inventory

**Current direction (approved 2026-10-10): FIFA Ultimate Team style.** Canvas with every screen
(dark + light), splash, intro and motion studies: https://claude.ai/artifact/8hn8NJJfAuN67SHtd6nKry.
Sources with exact values: `design/fifa/<Screen>.dc.html` (dark) and `<Screen>Light.dc.html`.
Where this file and those disagree, `design/fifa` and `src/theme/tokens.ts` win. The old look
(`design/screens`, `design/html`) is an archive.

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

## 1. Tokens → `apps/mobile/src/theme/tokens.ts`

The only place colours, fonts, radii and sizes live. Two palettes (`dark`, `light`) with the same
keys; `colors` is swapped in place by `setScheme`, module-level styles use `themed()`. Main keys:
`bg` / `board` (grounds), `panel` + `line` (angled panels), `gold`, `accentFill` / `accentFillDeep`
+ `onAccent` (volt actions), `accent` (volt as text), `success` (teal), `danger` (red), `track`,
`cardGold*` / `cardSilver*` / `cardBronze*` + `cardInk` (FUT tiers), `stripe` / `dot` / `chalk` /
`beam` / `lamp` (grounds). Radii are 2 (sharp) except pills and avatars.

## 2. Components → `apps/mobile/src/components/` (gallery: `/dev/components`)

| Component | What it is |
|---|---|
| `AngledBox` | SVG polygon background (cuts: panel, button, icon, hex, card, shield, tab) — the base of every shape below |
| `Button` | parallelogram; `primary` volt, `gold`, `secondary` panel, `outlineAccent`, `ghost`; optional `sub` second line |
| `Chip` / `StatusChip` / `Segmented` | angled; selected = gold; status chips outlined in their tone |
| `Card` / `StatTile` | angled panel with gold hairline (`highlight` volt edge, `dashed` empty) / number + caption tile |
| `IconButton` / `FavoriteButton` | angled square, gold icon |
| `Field` / `SearchInput` / `OtpInput` | angled inputs; focused = volt edge |
| `StepIndicator` / `StepTabs` | angled step bars (Maç kur, sign-up) |
| `TabBar` | angled bar, KEŞFET · MAÇLARIM · football (Maç kur) · FAVORİ · KARTIM |
| `MatchCard` / `MatchHero` | list tile with format badge and fill bar / volt "dolmak üzere" hero |
| `PlayerCard` / `FutMini` / `MiniCard` | full FUT card / small card with OVR, position, initials, name, age / open slot |
| `TeamRoster` | two squads of `FutMini` cards with KATIL / GEÇ slots, plus a YEDEKLER bench row when the match has bench seats |
| `Calendar` | month grid date picker (Monday first, Istanbul days, disabled days dimmed), used in Maç kur |
| `InviteSheet` | "Davet et": WhatsApp, SMS, copy link, system share — sent from the user's own phone |
| `CupTile` | Sahada Kupası tile: gold gradient (matches use volt), trophy, prize line, teams x/y bar; on Keşfet, Kupalar and the cup screen |
| `ClubCrest` | favourite club as a two-colour shield with initials (`clubColors` in tokens; no real crests) |
| `TacticsBackdrop` / `LinesBackdrop` / `NightBackdrop` | the three grounds (`Screen backdrop=`) |
| `Motion` | `GoldWipe`, `JoinToast`, `ConfirmedStamp`, `CheckBurst`, `FlipReveal` + `Rays`, haptics, `useBecameTrue` |
| `Sheet`, `Header`, `Screen`, `StickyBottomBar`, `NoticeBox`, `InfoRow`, `Avatar`, `Switch`, `Checkbox` | layout and small controls |

Icons: lucide-react-native via `Icon`, size 16–22, stroke 2.

---

## 3. Screen inventory → routes (`apps/mobile/src/app/`; design files in `design/fifa/`)

| Screen | Route file | Design |
|---|---|---|
| Launch intro | `index.tsx` | Splash |
| Nasıl çalışır (every signed-out launch) | `intro.tsx` | Intro |
| Hoş geldin, Telefon, Kod, Oyuncunu oluştur, İzinler | `(auth)/welcome · phone · otp · profile-setup · permissions` | Main, Phone, Otp, ProfileSetup, Permissions |
| Keşfet, Harita | `(tabs)/explore.tsx`, `(tabs)/map.tsx` | Explore, MapView |
| Maçlarım, Favoriler, Kartım | `(tabs)/matches · favorites · profile` | MyMatches, Favorites, Profile |
| Maç lobisi | `match/[id]/index.tsx` | Lobby |
| Kadroya gir | `match/[id]/checkout.tsx` | JoinConfirm |
| Yerinden vazgeç (sheet) | `match/[id]/cancel.tsx` | CancelSeat |
| Maç günü / check-in | `match/[id]/checkin.tsx` | CheckIn |
| Maç sonu (puanla + MVP) | `match/[id]/rate.tsx` | RateMvp |
| Kupalar, Sahada Kupası, Kupa oluştur (admin) | `tournaments.tsx`, `tournament/[id].tsx`, `admin/tournament.tsx` | — (built from `CupTile`, crew crests, `Calendar`; no canvas design yet) |
| Şehrin enleri | `leaderboard.tsx` (opened from the Keşfet tile only) | — (built from `Card`, `Chip`, avatars; gold rank numbers; no canvas design yet) |
| Oyunda | `oyunda.tsx` (+ `OyundaCard` on Kartım and player profile) | — (built from `Card`, `Chip`, `StatusChip`, `Field`; no canvas design yet) |
| İşletme modu (10n): Maçlar · AI ile maç kur (centre) · Tesis; Rapor opens from Maçlar | `(owner)/today.tsx`, `pitch.tsx`, `owner-report.tsx` (+ `OwnerPitchBar`; `TabBar` with owner `tabs`/`center`) | `design/fifa/OwnerMatches.dc.html`, `OwnerProfile.dc.html` |
| Owner's match | `owner-match/[id].tsx` | — (players + "Geldi", organizer call, cancel-hour sheet) |
| AI ile maç kur: start, listening, suggested matches, fix one | `owner-ai.tsx` | `design/fifa/OwnerAi.dc.html`, `OwnerAiListening.dc.html`, `OwnerAiResult.dc.html`, `OwnerAiEdit.dc.html` |
| Mode switch cards (Kartım → saha yöneticisi, Tesis → oyuncu) | `(tabs)/profile.tsx`, `(owner)/pitch.tsx` (+ `ChoiceCard`, `PlayerModeCard`) | `design/fifa/ProfileOwnerSwitch.dc.html`, `OwnerProfile.dc.html` |
| Şehir (10m sign-up step 2) | `(auth)/city.tsx` | `design/fifa/City.dc.html`, `CityPick.dc.html` |
| Rol (10m sign-up step 3) | `(auth)/role.tsx` | `design/fifa/Role.dc.html` |
| Tesisini seç (pitch admin sign-up) | `settings/claim.tsx?onboarding=1` | `design/fifa/OwnerSignup.dc.html` |
| Owner Maçlar / Tesis before approval | `(owner)/today.tsx`, `pitch.tsx` (+ `OwnerPendingBanner`) | `design/fifa/OwnerMatches.dc.html` (`pending`), `OwnerProfile.dc.html` |
| Maç aç (owner, "Elle kur" on AI ile maç kur) | `owner-create.tsx` | `design/fifa/OwnerCreate.dc.html` |
| Ayarlar for an admin without a card | `settings/index.tsx` (`is_player = false`) | `design/fifa/OwnerSettings.dc.html` |
| Hazırlanan maç (draft) | `owner-match/[id].tsx` | `design/fifa/OwnerDraft.dc.html` |
| Talebin onaylanmadı | `OwnerNoPitch` in `components/OwnerPitchBar.tsx` | `design/fifa/OwnerRejected.dc.html` |
| Yönetim / Tesis claim card: what approval publishes | `admin/index.tsx`, `(owner)/pitch.tsx` (+ `ClaimPrepared`) | `design/fifa/AdminClaim.dc.html` |
| Maç sohbeti | `match/[id]/chat.tsx` | Chat |
| Maçı yönet, Rezervasyon | `match/[id]/manage.tsx`, `match/[id]/booking.tsx` | Manage, Booking |
| Maç kur 1/2/3, Saha ekle, Maç kuruldu | `create/pitch.tsx`, `create/index.tsx`, `create/add-pitch.tsx`, `create/published.tsx` | PitchPick, CreateDetails, CreateSummary, AddPitch, Published |
| Oyuncu profili | `player/[id].tsx` | Player |
| Kartını paylaş (from Kartım: the card on a 9:16 Story, share sheet) | `share-card.tsx` | — (card as in Profile, night backdrop) |
| Kartını ayarla (after Oyuncunu oluştur only; teammates' ratings move the card after that) | `card.tsx` | — (card as in ProfileSetup/Profile) |
| Saha detayları | `pitch/[id].tsx` | — (10h: photos, CANLI, facilities, matches here; built from Card/StatusChip/Chip) |
| Bildirimler, Filtreler (sheet) | `notifications.tsx`, `filters.tsx` | Notifications, Filters |
| Oyuncu bildir, Saha bildir (sheets) | `report/[userId].tsx`, `report-pitch/[pitchId].tsx` | Report |
| Ayarlar (+ rıza, engellenenler, sahalarım, talep, ödemeler) | `settings/*` | Settings |
| Yönetim | `admin/index.tsx` | — |
| Yasal metinler, paylaşım linki | `legal/[doc].tsx`, `m/[code].tsx` | — |
| Ödeme (iyzico, later) | `payment/*` removed 2026-11-01 (seats are free); restore from git history with iyzico | — |
| Component gallery (dev) | `dev/components.tsx` | — |

Deliberate differences from the designs (keep them when comparing):
- PitchPick: "Saha ekle" is the + icon button next to Harita/Liste (2026-10-12; as a bottom bar it
  covered the map and the list), not an inline button under the list.
- Manage: a phone icon button at the end of the pitch line calls the pitch when it has a number
  (2026-10-12).
- CreateSummary: an optional "Fotoğraf ve video" picker (up to 6) under the note (2026-10-13).
- Lobby: "Saha detayları ve harita" link under the pitch chips, and a "Fotoğraf ve video" strip
  under Saha bilgisi when the organizer added any (2026-10-13).
- Profile: the "Kartını ayarla" link under the card caption was removed (10k, 2026-10-20); the card is tuned once at sign-up.
- Explore / MapView (10k, 2026-10-20): the list/map switch is a floating gold angled button bottom-right above the tab bar (`ViewToggle`), not the header map icon or the top Liste/Harita segmented control. Map pitches are small pin circles; zoomed out, count bubbles with a gold ring. A tapped pitch opens `PitchMapCard` (also in PitchPick).
- `Switch` (10k): angled track like the chips — gold gradient with a dark block when on, dark panel with a grey block when off — instead of the round iOS-style pill.

## 4. Logo, icon, splash

Mark: map pin with a pitch centre circle + halfway line + centre dot. In the app it is volt
(`accent`) with dark lines (`LogoMark`); the native splash shows it on the pitch ground
(#07120D dark / #F2EFE6 light). App icon (option B, `design/fifa/AppIcon.dc.html`): a gold FUT card
with the pin in dark ink, on the pitch-green ground with faint stripes — `assets/images/icon.png`
(1024, no corner radius), Android adaptive foreground = the card inside the safe zone on #07120D.
Wordmark: "SAHADA", Barlow Condensed 800, letter-spacing 3–6.

---

## 5. Copy conventions (Turkish)
- Money: "15 ₺", "2.800 ₺" (dot thousands, no decimals when whole). Use `Intl.NumberFormat('tr-TR')`.
- Dates: "Bugün 20:00", "Yarın 21:00", "Perşembe 21:00", "1 Ekim". Use `date-fns` with `tr` locale.
- Formats: "5'e 5", "6'ya 6", "7'ye 7", "8'e 8".
- Names on public surfaces: "Mert K."
- Tone: short, friendly, "sen" form.
