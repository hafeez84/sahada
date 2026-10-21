# Retention: keeping players playing

No subscriptions yet, so there's no cancel flow or dunning; "churn" here = a player who played once and doesn't play again. Key metric: **play again within 14 days, target 40%** (kill/continue line). Account deletion (Ayarlar → Hesabı sil) must stay easy (store rules, KVKK); no save offers there, only an optional one-question "Neden?" survey.

## Churn signals (player level)

| Signal | Risk | When it shows |
|---|---|---|
| Played once, no join in 10 days | High | Day 10 |
| No-show recorded | High (also a trust cost) | Same day |
| Low fair play received (< 3) | Medium: bad first experience | After rating |
| Left a match (cancelled seat) twice | Medium | Within 2 weeks |
| Push turned off | Medium | Any time |
| Captain: no match posted for 2 weeks | High (supply loss) | Week 2 |

## Interventions (all exist or are small)

| Trigger | Intervention | Status |
|---|---|---|
| Day after a match | Rate teammates → card moves → "Haftaya aynı saat? Tekrar kur" + save crew | Built |
| Crew's match reposted | Crew members get 24 h priority + push | Built (priority window) |
| Monday | Digest push with the week's matches near me | Built (0048) |
| Card overall changes | "Kartın değişti" push next morning | Built |
| Day 10 after first match, no join | Push: a match within 10 km, same weekday and hour as their first | Add (pg_cron + notifications) |
| No-show | Private in-app note: what happened, how reliability works; no public shaming | Add copy |
| Captain silent 2 weeks | Founder WhatsApp message, personal | Manual |
| Seasonal (Ramadan evenings, exams, summer heat) | Adjust suggested times; promote late or early matches | Manual / content |

## Health score (later, ~200 active players)

Last check-in recency (40%) + matches in last 30 days (30%) + crews (15%) + fair play received (15%). Under 40: the founder looks at it weekly.

## Paid churn (when Sahada+ exists)

Store subscriptions: Apple and Google handle cancellation and billing retries; there's no custom cancel flow. Use: an in-app "Sahada+ ne kazandırdı" monthly recap (matches filled, no-shows avoided) before renewal, and a pause instead of cancel for summer (offer via a free month code).

## Metrics (weekly, per city)

14-day repeat · 30-day active players · crews created · repeat-match share of all matches · no-show rate · captains active. Cohort by first-match week and by source ("Bizi nereden duydun?").
