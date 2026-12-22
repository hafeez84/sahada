// Writes the text pages (legal, support, account deletion, 404) as static HTML.
// The legal texts come from the app (apps/mobile/src/legal/docs.ts), so app and site never differ.
// Run after changing docs.ts or this file: node web/build.mjs   — the output is committed.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const here = new URL('.', import.meta.url);
const mobile = new URL('../apps/mobile/', here);
const ts = createRequire(mobile)('typescript');
const src = readFileSync(new URL('src/legal/docs.ts', mobile), 'utf8');
const docs = {};
new Function('exports', ts.transpileModule(src, { compilerOptions: { module: 'commonjs' } }).outputText)(docs);

const CONTACT = src.match(/const CONTACT = '(.+)'/)[1];
const mail = `<a href="mailto:${CONTACT}">${CONTACT}</a>`;

const page = (title, body) => `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Sahada</title>
<meta name="theme-color" content="#07120D">
<link rel="icon" href="/assets/favicon.png">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="nav"><div class="wrap"><a class="brand" href="/"><img src="/assets/icon-180.png" alt="">Sahada</a></div></header>
<main class="wrap doc">
<h1>${title}</h1>
${body.trim()}
</main>
<footer><div class="wrap">
<a href="/kvkk">KVKK Aydınlatma Metni</a><a href="/kosullar">Kullanım Koşulları</a><a href="/destek">Destek</a><a href="/hesap-sil">Hesap silme</a>
<span class="copy">© 2026 Sahada</span>
</div></footer>
</body>
</html>
`;

const pages = {
  kvkk: docs.LEGAL_DOCS.kvkk,
  kosullar: docs.LEGAL_DOCS.terms,
  'acik-riza': docs.LEGAL_DOCS.consent,
  'mesafeli-satis': docs.LEGAL_DOCS.distance,
  destek: {
    title: 'Destek',
    body: `
<p>Sahada ile ilgili her soru, sorun ve öneri için bize yaz: ${mail}. Genellikle 2 iş günü içinde yanıtlarız.</p>
<p>Daha hızlı yardımcı olabilmemiz için mesajında hesabına kayıtlı telefon numaranı, telefon modelini ve sorunun ne zaman olduğunu belirt.</p>
<h2>Sık karşılaşılanlar</h2>
<ul>
  <li><b>Giriş kodu gelmiyor.</b> Numaranı başında 0 olmadan yazdığından emin ol, bir dakika bekle ve kodu yeniden iste. Hâlâ gelmiyorsa bize yaz.</li>
  <li><b>Bir oyuncuyu şikâyet etmek istiyorum.</b> Oyuncunun profilinden ya da sohbetteki mesajına uzun basarak bildirebilir, Ayarlar &gt; Engellenen kullanıcılar bölümünden engellediklerini görebilirsin.</li>
  <li><b>Sahamın bilgileri yanlış.</b> İşletmeciysen uygulamada sahanı sahiplen; değilsen saha sayfasından bildir ya da bize yaz.</li>
  <li><b>Hesabımı silmek istiyorum.</b> <a href="/hesap-sil">Hesap silme</a> sayfasına bak.</li>
  <li><b>Kişisel verilerim.</b> KVKK kapsamındaki başvuruların için <a href="/kvkk">KVKK Aydınlatma Metni</a>'ne bak.</li>
</ul>`,
  },
  'hesap-sil': {
    title: 'Hesap silme',
    body: `
<p>Sahada hesabını ve ona bağlı verileri istediğin zaman silebilirsin.</p>
<h2>Uygulamadan</h2>
<ol>
  <li>Sahada'yı aç ve <b>Kartım</b> sekmesine git.</li>
  <li>Sağ üstteki <b>Ayarlar</b> simgesine dokun.</li>
  <li>En altta <b>Hesabı sil</b>'e dokun ve onayla.</li>
</ol>
<h2>Uygulamaya erişemiyorsan</h2>
<p>Hesabına kayıtlı telefon numaranı yazarak ${mail} adresine “Hesabımı sil” konulu bir e-posta gönder. Numaranın sana ait olduğunu doğruladıktan sonra hesabını en geç 30 gün içinde sileriz.</p>
<h2>Ne silinir, ne saklanır</h2>
<ul>
  <li>Hesabını sildiğinde profilin anonimleştirilir: adın, telefon numaran, fotoğrafın ve profil bilgilerin kaldırılır.</li>
  <li>Güvenlik ve uyuşmazlık kayıtları, ilgili mevzuattaki zamanaşımı süreleri boyunca saklanır ve sonra silinir.</li>
</ul>
<p>Ayrıntılar: <a href="/kvkk">KVKK Aydınlatma Metni</a>.</p>`,
  },
  404: { title: 'Sayfa bulunamadı', body: `<p>Aradığın sayfa yok ya da taşınmış. <a href="/">Ana sayfaya dön</a>.</p>` },
};

for (const [slug, { title, body }] of Object.entries(pages)) writeFileSync(new URL(`${slug}.html`, here), page(title, body));
console.log(`wrote ${Object.keys(pages).length} pages`);
