# SEO: pre-launch checklist for the planned site

There's no site to audit yet (domain pending). This is the checklist to pass before the site in `site-architecture.md` goes live, then the first audit to run 30 days after.

## Executive summary

Biggest risks for this site: thin directory pages (4,338 pitch pages with little unique content), Turkish slug and character handling, and share-link pages (`/m/<code>`) creating thousands of near-duplicate URLs. All three are handled below.

## Crawl and index

- [ ] `robots.txt`: allow all public pages; disallow `/m/` and `/match/` share pages from crawling? **No:** keep them crawlable but `noindex, follow` (they're personal and short-lived).
- [ ] XML sitemaps split by type: `sitemap-cities.xml`, `sitemap-districts.xml`, `sitemap-pitches.xml` (only indexable pitches), `sitemap-guides.xml`; index in Search Console and robots.txt.
- [ ] `noindex` on pitch pages without Sahada data, on cities with fewer than 3 pitches, on search and filter URLs.
- [ ] One canonical per page, self-referencing; https, non-www (or www) chosen once with 301s.
- [ ] Closed pitches return 410; renamed slugs 301.

## Technical

- [ ] Server-rendered HTML (no client-only rendering of the list or the pitch details).
- [ ] Core Web Vitals on mobile 4G: LCP < 2.5 s (static map image, not an interactive map above the fold), INP < 200 ms, CLS < 0.1.
- [ ] Images: WebP, sized, lazy below the fold; alt text in Turkish ("Malatya Battalgazi'de açık halı saha").
- [ ] `<html lang="tr">`; no hreflang (Turkish only).
- [ ] Turkish characters in titles and content; slugs transliterated (ı→i, ş→s, ğ→g, ç→c, ö→o, ü→u).
- [ ] HTTPS, HSTS, no mixed content.

## On-page

- [ ] Unique title (≤ 60) and meta (150–160) per page from templates in `programmatic-seo.md`.
- [ ] One H1 matching the query ("Malatya halı sahaları"); H2s for list, map, open matches, FAQ.
- [ ] City pages have at least 3 conditional sentences unique to the city (counts, districts, prices).
- [ ] Breadcrumbs on directory and guide pages; schema per `schema.md`.
- [ ] No keyword cannibalization: one page per query (city page owns "[il] halı saha"; price page owns "halı saha fiyatları").

## Trust (E-E-A-T)

Company and contact on `/destek`, KVKK and terms pages, the founder on `/basin`, sources cited on the price page, "Saha bilgisi yanlış mı?" on pitch pages, owners' claimed pitches marked as verified.

## Local

Sahada itself has no premises, so no Google Business Profile for now. Help partner pitches keep theirs accurate (opening hours, phone) and add the Sahada link to their profile's website field if they agree.

## 30 days after launch

Search Console coverage (indexed vs submitted per sitemap), queries in positions 8 to 20 for city pages (improve those first), Core Web Vitals report, rich results report for breadcrumbs and events.
