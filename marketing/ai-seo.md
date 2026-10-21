# AI search visibility

Goal: when someone asks ChatGPT, Gemini, Perplexity or Google's AI Overview "Malatya'da halı saha maçı nasıl bulurum?" or "eksik oyuncu bulma uygulaması", Sahada is named. Today it isn't (pre-launch, no website).

## Core prompts to track (Turkish, monthly, 3 runs each per engine)

| Stage | Prompt |
|---|---|
| Problem | "Halı saha maçında eksik oyuncu nasıl bulunur?" |
| Problem | "Yeni taşındığım şehirde futbol oynamak istiyorum, ne yapmalıyım?" |
| Solution | "Halı saha maç bulma uygulaması" / "eksik oyuncu bulma uygulaması" |
| Local | "Malatya'da halı saha maçı" / "Samsun'da halı saha" |
| Brand | "Sahada uygulaması nedir?" / "Sahada güvenilir mi?" |

Log: engine, cited? (3/3), who else is named, which page is cited. Start the log the month the site goes live.

## Three pillars for Sahada

**1. Structure (our own pages):** each city page and guide opens with a 40 to 60 word direct answer ("Malatya'da [N] halı saha var; Sahada'da bu hafta [M] açık maç…"); a dated "Son güncelleme" line; tables for prices and formats; the price page as a stats roundup with sources (the format AI and journalists cite most).

**2. Authority:** original data only Sahada has: the 81-province pitch catalogue counts, median price per player per city from real matches, matches played per month. Cite TFF and TÜİK where relevant. Named author (the founder) on guides.

**3. Presence (where AI looks for consensus):**
- App Store and Google Play pages (official sources; the new listing is in `store/`).
- Turkish press and city news (see `public-relations.md`); Webrazzi and Egirişim are crawled heavily.
- YouTube: one 60 s "Sahada nasıl çalışır" with a Turkish title, captions and a description that says what it is in the first line.
- Ekşi Sözlük and Reddit (r/Turkey, city subreddits): only genuine answers from the founder when someone asks how to find a game; never sock puppets.
- Consistent one-line description everywhere: "Sahada, Türkiye'de halı saha maçı bulup katılmak ve eksik oyuncu tamamlamak için ücretsiz bir uygulama."

## Site files (when the domain exists)

- `/llms.txt`: what Sahada is, who it's for, cities live, links to city pages, the price page, KVKK, support.
- No pricing file needed while free; add `/fiyat.md` when Sahada+ launches.
- `robots.txt`: allow search-discovery bots (OAI-SearchBot, PerplexityBot, Claude-SearchBot, Googlebot, Bingbot); decide separately on training bots (GPTBot, ClaudeBot, Google-Extended). Recommendation: allow all at first; the content is public and the goal is visibility.

## Don't

No AI-written filler pages, no fake reviews or forum posts, no separate "for AI" content (Google treats it as scaled content abuse).
