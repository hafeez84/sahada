# Image assets: review and launch list

## Reviewed (21 Oct)

| Asset | Status | Note |
|---|---|---|
| Store screenshots, 8 iOS (1320×2868) + 8 Play (1080×2160) | Good | Real UI, framed, first caption carries "halı saha". 7 of 8 Play shots are native Android; 03-harita is the iOS capture until the Android Maps key exists |
| Screenshot 1 shows the "Şehrin enleri" tile | Minor | The launch plan switches that tile off (`app_config.explore_leaderboard = false`). The store would show a tile users won't see; reshoot shot 1 with the flag off when the key-driven Android reshoot happens (one session for both) |
| Play feature graphic 1024×500 | OK | Gold shield + "SAHADA" + "Halı saha maçını bul, takımını seç, sahada tanış." Readable at small size. Optional city version for launch: "Malatya ve Samsun'da halı saha maçları" |
| Icon 512 | Good | Gold shield with pin, distinct on dark |
| Story/reel frames (`~/Desktop/Sahada-Stories`) | Good | iPhone frame, logo hidden; content_guide.md says which file goes where |

## Needed for launch (in order)

1. **Site OG image** 1200×630: feature-graphic style (dark stripes, gold shield, one line "Bu akşam maç var. Yerini ayır."). Make it with the same Python/PIL pipeline as `store/make_screenshots.py`, not AI (text must be exact).
2. **Per-city OG** (`/malatya`, `/samsun`): same template + city name. Same script, one parameter.
3. **Instagram profile picture** 320×320: the icon on dark, no text.
4. **Captain recruitment post** 1080×1350 (4:5): real lobby screenshot in the iPhone frame + "Haftalık maçını Sahada'ya ekle, eksikleri biz gösterelim." Use real UI only; AI models invent fake interfaces.
5. **Pitch sticker** A5 (print, 300 dpi): shield + "Eksik var mı? Sahada'da tamamla" + store link (see marketing-ideas.md #2).

## Rules

- Product shots: real screenshots only, demo data (fictional players, real pitch pins without names), as in the store set.
- AI images (Higgsfield credits are gone after the trial): only for mood/b-roll, never a fake app screen, and labelled as AI in ads where Meta asks.
- Web: serve WebP, < 200 KB per image, explicit width/height, alt text in Turkish.
