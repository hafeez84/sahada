# Email at Sahada

**Decision: no marketing email.** Sahada signs in by phone and stores no e-mail address; the consent screen promises "SMS veya e-posta ile ticari ileti göndermeyiz" (tr.ts, notifications intro). Commercial e-mail or SMS in Türkiye needs İYS registration and opt-in; we have neither and don't need them. The player lifecycle runs on push + in-app (`founder/email-sequence.md`, adapted to push on 20 Oct).

## What e-mail is allowed and useful

| Use | Allowed? | Notes |
|---|---|---|
| One-to-one outreach to pitch owners, page admins, journalists | Yes (B2B, individual, not bulk) | From a founder address on the final domain (`hafiz@<domain>`), plain text, one ask per mail. Templates live in public-relations.md and influencer-marketing.md |
| Store review contact, support replies | Yes | `destek@<domain>`: required for Play's contact e-mail; blocked on the domain |
| Receipts for the future seat fee | Later | iyzico sends its own; we'd need an e-mail field then, with its own KVKK notice |
| Newsletter, win-back, promotions | No | Push only, within the "Yakındaki yeni maçlar" switch |

## Fix found while checking

`tr.ts` line 344 (payments history note): "Faturaların kayıtlı e-posta adresine gönderilir." The app has no e-mail field, so this line is wrong today. It belongs to the paid flow (10d, not live), so it's invisible at launch; rewrite it when the seat fee is built ("Ödeme makbuzu iyzico tarafından gönderilir…"). Not changed now to keep the app diff small.

## Setup needed (with the domain)

- Google Workspace or Zoho Mail free tier on the domain: `hafiz@`, `destek@`.
- SPF, DKIM, DMARC (p=none at first) before the first outreach mail, so mails to page admins don't land in spam.
