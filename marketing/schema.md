# Structured data for the planned site

JSON-LD, server-rendered, generated from the same Supabase data as the visible page (never mark up anything not shown).
Google feature reality (2026): FAQ rich results ended 7 May 2026 and HowTo in 2023, so FAQ markup is optional semantics only; breadcrumbs, Organization/WebSite (site name), SoftwareApplication, Event and LocalBusiness-type data are still used.

## Home page: Organization + WebSite + app

```json
{
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": "https://<domain>/#org", "name": "Sahada", "url": "https://<domain>/",
      "logo": "https://<domain>/logo.png",
      "sameAs": ["https://www.instagram.com/<handle>", "https://www.tiktok.com/@<handle>"] },
    { "@type": "WebSite", "@id": "https://<domain>/#site", "name": "Sahada", "url": "https://<domain>/", "inLanguage": "tr-TR", "publisher": { "@id": "https://<domain>/#org" } },
    { "@type": "MobileApplication", "name": "Sahada: Halı Saha Maçı Bul", "operatingSystem": "iOS, Android",
      "applicationCategory": "SportsApplication", "inLanguage": "tr",
      "offers": { "@type": "Offer", "price": "0", "priceCurrency": "TRY" },
      "downloadUrl": ["<App Store URL>", "<Google Play URL>"] }
  ]
}
```
Add `aggregateRating` to the app only after the stores show real ratings, copied from the stores.

## City page: ItemList of pitches + breadcrumbs

```json
{
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "BreadcrumbList", "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Ana sayfa", "item": "https://<domain>/" },
      { "@type": "ListItem", "position": 2, "name": "Halı sahalar", "item": "https://<domain>/halisaha" },
      { "@type": "ListItem", "position": 3, "name": "Malatya", "item": "https://<domain>/halisaha/malatya" } ] },
    { "@type": "ItemList", "name": "Malatya halı sahaları", "numberOfItems": 37,
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "url": "https://<domain>/saha/<slug>", "name": "<Saha adı>" } ] }
  ]
}
```

## Pitch page: SportsActivityLocation

```json
{
  "@context": "https://schema.org",
  "@type": "SportsActivityLocation",
  "name": "<Saha adı>",
  "url": "https://<domain>/saha/<slug>",
  "address": { "@type": "PostalAddress", "streetAddress": "<adres>", "addressLocality": "<ilçe>", "addressRegion": "<il>", "addressCountry": "TR" },
  "geo": { "@type": "GeoCoordinates", "latitude": 38.3552, "longitude": 38.3095 },
  "amenityFeature": [ { "@type": "LocationFeatureSpecification", "name": "Duş", "value": true } ],
  "aggregateRating": { "@type": "AggregateRating", "ratingValue": "4.6", "ratingCount": "23", "bestRating": "5" }
}
```
`aggregateRating` only from **Sahada's own** player ratings (never Google's), and only when shown on the page. `telephone` only when the number's source allows publishing it (owner-claimed or user-confirmed).

## Cup page: Event

```json
{
  "@context": "https://schema.org",
  "@type": "SportsEvent",
  "name": "Sahada Kupası Malatya",
  "startDate": "2026-11-07T10:00:00+03:00",
  "endDate": "2026-11-07T18:00:00+03:00",
  "eventStatus": "https://schema.org/EventScheduled",
  "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
  "location": { "@type": "SportsActivityLocation", "name": "<partner saha>", "address": { "@type": "PostalAddress", "addressLocality": "Malatya", "addressCountry": "TR" } },
  "organizer": { "@id": "https://<domain>/#org" },
  "offers": { "@type": "Offer", "price": "0", "priceCurrency": "TRY", "url": "https://<domain>/kupa/<slug>" }
}
```
(The date above is a placeholder; generate from the cup record.)

## Checklist

- [ ] Rich Results Test passes for breadcrumbs and events; Schema.org validator for the rest.
- [ ] Values match the visible page (rating, counts, dates).
- [ ] Times with +03:00 (Europe/Istanbul).
