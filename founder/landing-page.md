<!-- /founder:landing-page · 2026-10-20 · input: Sahada landing page in Turkish for Malatya and Samsun players: app download, show nearby matches. Domain still to choose (e.g. sahada.futbol). -->
# Sahada landing page (Turkish)

Assumption: one page per city (`/malatya`, `/samsun`) with the same copy and the city name swapped; the match count comes live from the database.
Assumption: the page's only job is the store download. Two buttons: App Store and Google Play (77% of Turkish mobile traffic is Android, per the launch plan's StatCounter figure, so Google Play goes first).

## 1. Hero

**Headline:** Malatya'da bu akşam maç var. Yerini ayır, sahaya çık.

**Subheadline:** Eksik oyuncu arayan maçları haritada gör, iki dokunuşla kadroya gir. Şehre yeni geldiysen de, ekibin eksikse de: hepsi Sahada'da.

**Buttons:** "Google Play'den indir" · "App Store'dan indir"

**Proof line:** "Şu an Malatya'da [canlı: açık maç sayısı] açık maç · Türkiye'de 4.338 halı saha haritada"

Visual: the iPhone with the Keşfet map (the Reel 4 frame), a pin showing "9/14".

## 2. Problem

**Headline:** "Her hafta 2-3 kişi eksik, son saatte arıyorum."

- **Grupta yazıyorlar, gelmiyorlar.** "+1" yazan sahaya gelmeyince saha parasının farkı kaptana kalıyor.
- **Yeni şehirde kime yazacağını bilmiyorsun.** Ders ya da iş bitiyor, oynamak istiyorsun ama tanıdığın bir grup yok.
- **"Eksik var" postları hep geç.** Gördüğünde maç çoktan dolmuş oluyor.

(Lines from the personas in `persona-gen.md`; replace with real interview quotes once `user-interviews.md` interviews are done.)

## 3. Solution

**Headline:** Maç bulmak, kadro tamamlamak, gelenleri görmek: tek yerde.

- **Yakınındaki maçları gör.** Konumuna 25 km içindeki açık maçlar listede ve haritada; kaç yer kaldığı, saat ve saha bilgisi önünde. Bir dakikadan kısa sürede maçını seçersin.
- **Gelen belli, gelmeyen belli.** Sahaya gelince uygulama seni otomatik işaretler; kaptan da "Geldi" diye işaretleyebilir. Her oyuncunun katılım oranı görünür, kadroya güvenilir insanlar girer.
- **Kartın her maçla yükselir.** Takım arkadaşların maçtan sonra hızını, pasını, şutunu puanlar; FIFA tarzı kartın güncellenir. İyi oynadıysan herkes görür.

## 4. Nasıl çalışır

1. **İndir, numaranı yaz.** Şifre yok: telefonuna gelen 6 haneli kodla gir.
2. **Maçı seç.** Yakınındaki maçlardan birini aç, kadroyu ve boş yerleri gör.
3. **Maça katıl.** İki dokunuşla yerini al; maçtan 1 saat ve 10 dakika önce hatırlatma gelir.
4. **Sahaya çık.** Saha parasını sahada nakit ödersin; uygulama seni kendiliğinden işaretler.

## 5. Social proof (early stage)

Proof that fits: the live open-match count per city (real, updates itself), the first captains' names with their consent, and the number of matches played this month once it is over 20.

- `[Quote from a Malatya captain: how many players he used to chase each week, and what happened the first time he posted his match in Sahada]`
- `[Quote from a student who moved to the city: how long it took to find a game before, and the first match through Sahada]`

Collect both with written consent (KVKK), and use them only as said.

## 6. Price

**"Uygulama ücretsiz. Maça katılmak ücretsiz. Saha payını sahada nakit ödersin."**
Worth it: a single no-show costs a captain more than the app ever will.
(Keep this line only while it is true; when Sahada+ starts, add "Kaptanlar için Sahada+: ayda 79 TL" per `pricing-strategy.md`.)

## 7. SSS

**Tanımadığım insanlarla oynamak güvenli mi?**
Her oyuncunun katılım oranı ve fair play puanı profilinde görünür. Sorun çıkaranı tek dokunuşla bildirir, engellersin; kaptan güvenmediği oyuncuyu maçtan çıkarabilir.

**Seviyem yetmezse?**
Maçlar format ve seviyeye göre açılır; katılmadan önce kadrodaki herkesin kartını görürsün. Sana uygun maçı seçersin.

**Ücretli mi?**
Hayır. Uygulama ve maça katılmak ücretsiz; sadece sahanın payını sahada nakit ödersin, her zaman olduğu gibi.

**Konumumu ne için kullanıyorsunuz?**
Yakınındaki maçları göstermek ve maç saatinde sahaya geldiğini anlamak için. Konumun başka kullanıcılarla paylaşılmaz; izin vermezsen şehrindeki maçları yine görürsün. Ayrıntılar KVKK aydınlatma metninde.

**Şehrimde maç yoksa?**
Maçı sen kur: sahayı seç, saati belirle, linki WhatsApp grubuna at. Boş yerler Sahada'daki oyunculara görünür.

## 8. Final CTA

**Headline:** Bu akşamki maç seni bekliyor.
**Buttons:** "Google Play'den indir" · "App Store'dan indir"
**Risk reversal:** "Ücretsiz. Kredi kartı yok, şifre yok."

## 9. SEO

- **Title tag (56):** Sahada: Malatya halı saha maçı bul, eksik oyuncu tamamla
- **Meta description (156):** Malatya'da bu akşam oynanacak halı saha maçlarını haritada gör, iki dokunuşla kadroya gir. Eksik oyuncunu tamamla, gelenleri gör. Uygulama tamamen ücretsiz.
- **Keywords:** "malatya halı saha", "halı saha eksik oyuncu", "halı saha maç bul"

Before publishing: the domain must be final, the support and privacy links on the page and in the store listings must point to it (not sahada.app, which belongs to another company), and the page needs the KVKK notice link in the footer.
