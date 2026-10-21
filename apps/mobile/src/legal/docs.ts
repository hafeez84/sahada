// Legal documents shown in the in-app web view (/legal/[doc]). DRAFTS: must be reviewed by a
// lawyer. The controller is the founder as a natural person until a company is registered.
// Body HTML only — page chrome and colours come from ./page.ts.

export type LegalDoc = 'kvkk' | 'terms' | 'consent' | 'distance';

const CONTROLLER = 'Hafizullah QASEMI';
const CONTACT = 'h.qasemy@gmail.com';
const UPDATED = '18 Ekim 2026';

export const LEGAL_DOCS: Record<LegalDoc, { title: string; body: string }> = {
  kvkk: {
    title: 'KVKK Aydınlatma Metni',
    body: `
<p class="draft">Taslak — yayına almadan önce hukuki inceleme gereklidir.</p>
<p>Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu (“KVKK”) m.10 uyarınca, Sahada uygulamasını kullanan kişileri kişisel verilerinin nasıl işlendiği hakkında bilgilendirmek için hazırlanmıştır. Son güncelleme: ${UPDATED}.</p>

<h2>1. Veri sorumlusu</h2>
<p>Kişisel verilerinden, uygulamanın geliştiricisi ${CONTROLLER} (gerçek kişi) veri sorumlusu olarak sorumludur. İletişim: ${CONTACT}.</p>

<h2>2. İşlenen kişisel veriler</h2>
<ul>
  <li><b>Kimlik ve iletişim:</b> ad, soyad, cep telefonu numarası.</li>
  <li><b>Profil:</b> doğum yılı (yaş sınırı ve diğer oyunculara yaşının gösterilmesi için; yılın kendisi gösterilmez), şehir, mevki, seviye, cinsiyet (yalnızca kadın maçlarına katılım kontrolü için), isteğe bağlı profil fotoğrafı.</li>
  <li><b>Konum:</b> yakındaki maçları göstermek ve sahada check-in yapmak için cihaz konumu. Konumun diğer oyunculara gösterilmez ve sürekli takip edilmez.</li>
  <li><b>Maç ve katılım:</b> kurduğun ve katıldığın maçlar, check-in kayıtları, iptaller, katılım oranı, oyuncuların verdiği fair-play ve yetenek puanları (oyuncu kartı), "maçın oyuncusu" oyları, maçta seçtiğin takım, ekip üyelikleri, favori sahaların ve ekiplerin. Diğer oyuncular profilinde adını ve soyadının baş harfini, yaşını, mevkini, şehrini, katılım tarihini, oyuncu kartını ve maç sayılarını görebilir.</li>
  <li><b>Profil ekleri:</b> tuttuğun takım, seçtiğin kart görseli ve isteğe bağlı olarak "Oyunda" bölümüne yazdığın oyunlar ve oyun hesabı adların (PSN, Xbox, Steam, EA, Riot, Epic, Konami).</li>
  <li><b>Maç fotoğraf ve videoları:</b> organizatörün maça eklediği fotoğraf ve kısa videolar; maçı görebilen herkes görür. Başkalarının görüntüsünü eklemeden önce onlardan izin almak organizatörün sorumluluğundadır.</li>
  <li><b>Saha sahipleri:</b> bir sahayı sahiplenen işletmecinin sahiplik doğrulaması için verdiği bilgiler, sahanın telefon numarası ve yüklediği saha fotoğrafları.</li>
  <li><b>Maç sohbeti:</b> maç sohbetine yazdığın mesajlar ve gönderdiğin fotoğraflar. Fotoğraflar küçültülerek saklanır ve yalnızca o maçın sohbetindeki kişilere gösterilir.</li>
  <li><b>Güvenlik:</b> şikâyet ve engelleme kayıtları, giriş denemeleri, hesap güvenliği için tutulan işlem kayıtları.</li>
  <li><b>Cihaz:</b> bildirim gönderebilmek için cihaz bildirim anahtarı, uygulama sürümü ve kötüye kullanımı önlemek için cihaza özel rastgele bir kimliğin şifrelenmiş (geri çevrilemez) hâli.</li>
  <li><b>Hata kayıtları:</b> uygulama çöktüğünde veya hata verdiğinde teknik hata bilgisi (cihaz modeli, işletim sistemi, hata ayrıntısı). Adın veya telefon numaran bu kayıtlara eklenmez.</li>
</ul>

<h2>3. İşleme amaçları ve hukuki sebepler</h2>
<ul>
  <li>Hesabını oluşturmak, telefonunu doğrulamak, maç kurmanı ve maçlara katılmanı sağlamak — <i>sözleşmenin kurulması ve ifası (KVKK m.5/2-c)</i>.</li>
  <li>Maçların güvenli yürümesi: katılım oranı, puanlama, sahte maç ve dolandırıcılığın önlenmesi, şikâyetlerin incelenmesi — <i>meşru menfaat (m.5/2-f)</i>.</li>
  <li>Yasal yükümlülükler ve resmi taleplerin karşılanması — <i>hukuki yükümlülük (m.5/2-ç)</i>.</li>
  <li>Maç önerileri ve kampanya bildirimleri — yalnızca <i>açık rızan</i> varsa (m.5/1) ve yalnızca uygulama bildirimi olarak. Sahada, SMS veya e-posta ile ticari ileti göndermez. Rızanı Ayarlar &gt; Açık rıza ve ileti tercihleri bölümünden her an geri alabilirsin.</li>
</ul>

<h2>4. Kimlerle paylaşılır</h2>
<ul>
  <li><b>Diğer oyuncular:</b> adın ve soyadının baş harfi (“Mert K.”), yaşın, mevki, seviye, şehrin, oyuncu kartın, katılım oranı, fair-play puanı, tuttuğun takım ve "Oyunda" bölümüne yazdıkların. Şehrinin aylık sıralamasında ("Şehrin enleri") adın ve sıran görünebilir. Telefon numaran diğer oyunculara gösterilmez.</li>
  <li><b>Maçın organizatörü:</b> bir maçta yer tuttuğunda, o maçın organizatörü seni arayabilmek için telefon numaranı görür (ör. maç saatinde gelmediğinde). Maçtan ayrıldığında numaran organizatöre artık gösterilmez.</li>
  <li><b>Sahanın işletmecileri:</b> bir sahanın Sahada'da açtığı boş saatlerden birini ayırttığında, o sahanın onaylı işletmecileri adını ve telefon numaranı görür (ör. rezervasyonu teyit etmek için). Sahaya gelen oyuncuları "Geldi" olarak işaretleyebilirler.</li>
  <li><b>Hizmet sağlayıcılar:</b> veritabanı, dosya ve sunucu hizmeti (Supabase, AB veri merkezi), SMS doğrulama sağlayıcısı (Twilio), bildirim altyapısı (Apple, Google, Expo), hata kayıt hizmeti (Sentry, AB veri merkezi).</li>
  <li><b>Yetkili kurumlar:</b> kanunen zorunlu hâllerde.</li>
</ul>
<p>Bu sağlayıcıların bir kısmı yurt dışında bulunduğundan veriler KVKK m.9 kapsamında yurt dışına aktarılır; aktarım, Kurul’un yayımladığı standart sözleşmeler ile yapılır. [Standart sözleşme bildirim tarihleri eklenecek.]</p>

<h2>5. Saklama süresi</h2>
<p>Verilerin hesabın açık olduğu sürece saklanır. Hesabını sildiğinde profilin anonimleştirilir; güvenlik ve uyuşmazlık kayıtları ilgili mevzuattaki zamanaşımı süreleri boyunca saklanıp sonra silinir.</p>

<h2>6. Toplama yöntemi</h2>
<p>Veriler uygulama üzerinden, senin girdiğin bilgilerden ve uygulamayı kullanırken otomatik olarak toplanır.</p>

<h2>7. Hakların (KVKK m.11)</h2>
<p>Verilerinin işlenip işlenmediğini öğrenme, bilgi talep etme, amacına uygun kullanılıp kullanılmadığını öğrenme, aktarıldığı üçüncü kişileri bilme, eksik veya yanlış işlenmişse düzeltilmesini, silinmesini veya yok edilmesini isteme, otomatik analiz sonucu aleyhine bir sonuca itiraz etme ve zarara uğradıysan tazmin talep etme haklarına sahipsin.</p>
<p>Başvurunu uygulamada kayıtlı telefon numarana bağlı hesabınla ilgili olduğunu belirterek ${CONTACT} adresine e-posta ile veya [posta adresi eklenecek] adresine yazılı olarak iletebilirsin. Başvurular en geç 30 gün içinde ücretsiz yanıtlanır.</p>
`,
  },

  terms: {
    title: 'Kullanım Koşulları',
    body: `
<p class="draft">Taslak — yayına almadan önce hukuki inceleme gereklidir.</p>
<p>Son güncelleme: ${UPDATED}. Sahada’yı kullanarak bu koşulları kabul etmiş olursun.</p>

<h2>1. Hizmet</h2>
<p>Sahada, halı saha maçı kurmak ve maçlara katılmak isteyen kişileri buluşturan bir platformdur. Sahada sahaları işletmez; saha kiralaması organizatör ile saha arasında yapılır. Saha ücreti maç günü sahada nakit ödenir.</p>
<p>Uygulamayı kullanmak ve maçlara katılmak şimdilik ücretsizdir. Ücretli özellikler eklenirse fiyatlar önceden açıkça gösterilir.</p>

<h2>2. Hesap</h2>
<ul>
  <li>Uygulamayı kullanmak için 18 yaşını doldurmuş olman ve kendi telefon numaranla kayıt olman gerekir. Her numarayla tek hesap açılır.</li>
  <li>Profilinde gerçek adını kullanmalısın. Hesabının güvenliğinden sen sorumlusun.</li>
</ul>

<h2>3. Maç kurma ve katılma</h2>
<ul>
  <li>Organizatör, maçın gerçek ve sahanın o saatte müsait olduğunu kontrol etmekten sorumludur.</li>
  <li>Aynı anda en fazla 10 açık maç kurabilir, aynı saatte birden fazla maç kuramazsın.</li>
  <li>Maçtan 24 saat öncesine kadar yerinden ücretsiz vazgeçebilirsin. Daha geç iptaller ve habersiz gelmemek katılım oranını düşürür.</li>
  <li>Yeterli oyuncu toplanmazsa ya da saha ayrılamazsa maç iptal edilir ve katılan herkese bildirim gider.</li>
</ul>

<h2>4. Davranış kuralları</h2>
<p>Sahte maç kurmak, oyunculardan uygulama dışında para veya IBAN istemek, taciz, hakaret ve tehdit yasaktır. Bu davranışları uygulama içinden bildirebilirsin. Kurallara uymayan hesaplar kısıtlanabilir veya kapatılabilir.</p>

<h2>5. Sorumluluk</h2>
<p>Maçlar spor faaliyetidir ve sakatlanma riski taşır; katılım kendi sorumluluğundadır. Sahada, sahanın durumu, saha ile organizatör arasındaki anlaşmazlıklar ve oyuncuların birbirine karşı davranışları nedeniyle doğan zararlardan, kanunen sorumlu tutulamayacağı ölçüde sorumlu değildir.</p>

<h2>6. Hesabın silinmesi</h2>
<p>Hesabını istediğin zaman Ayarlar &gt; Hesabı sil ile silebilirsin. Ayrıntılar için KVKK Aydınlatma Metni’ne bak.</p>

<h2>7. Değişiklikler ve uygulanacak hukuk</h2>
<p>Koşullar değişirse uygulama içinden haber veririz. Bu koşullara Türkiye Cumhuriyeti hukuku uygulanır; uyuşmazlıklarda tüketici hakem heyetleri ve tüketici mahkemeleri yetkilidir.</p>
<p>İletişim: ${CONTACT}</p>
`,
  },

  consent: {
    title: 'Açık Rıza ve Ticari İleti Onayı',
    body: `
<p class="draft">Taslak — yayına almadan önce hukuki inceleme gereklidir.</p>
<p>Bu onay isteğe bağlıdır. Vermesen de uygulamayı tamamen kullanabilirsin.</p>

<h2>Ne için onay veriyorsun?</h2>
<p>6563 sayılı Elektronik Ticaretin Düzenlenmesi Hakkında Kanun ve KVKK m.5/1 uyarınca; ${CONTROLLER} tarafından, adın, telefon numaran, şehrin, mevkin, seviyen ve maç geçmişin kullanılarak sana uygun maç önerileri, yeni sahalar ve kampanyalar hakkında yalnızca uygulama içi anlık bildirim yoluyla ileti gönderilmesine onay vermiş olursun. Sahada, SMS veya e-posta ile ticari ileti göndermez.</p>

<h2>Geri alma</h2>
<p>Onayını Ayarlar &gt; Açık rıza ve ileti tercihleri bölümünden veya ${CONTACT} adresine yazarak, hiçbir gerekçe göstermeden ve ücretsiz olarak geri alabilirsin. Geri alma, o tarihten sonraki gönderimleri durdurur.</p>
<p>Maçınla ilgili hatırlatma, onay ve iptal bildirimleri ticari ileti değildir; bunlar hizmetin parçası olarak bu onaydan bağımsız gönderilir.</p>
`,
  },

  distance: {
    title: 'Ön Bilgilendirme Formu ve Mesafeli Hizmet Sözleşmesi',
    body: `
<p class="draft">Taslak — uygulama içi ödeme açılmadan önce hukuki inceleme ile tamamlanmalıdır.</p>
<p>6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği uyarınca.</p>

<h2>1. Taraflar</h2>
<p><b>Hizmet sağlayıcı:</b> ${CONTROLLER}<br><b>Kullanıcı:</b> Sahada’da kayıtlı, maça yer ayıran kişi.</p>

<h2>2. Hizmetin konusu</h2>
<p>Seçtiğin maçta senin için bir oyuncu yeri ayrılması. Saha hizmeti Sahada tarafından değil, saha işletmesi tarafından verilir; saha payı maç günü sahada nakit olarak organizatöre ödenir.</p>

<h2>3. Ücret</h2>
<p>Yer ayırma şu an <b>ücretsizdir</b>; uygulama üzerinden hiçbir ödeme alınmaz. Gösterilen kişi başı saha payı bilgilendirme amaçlıdır ve sahada ödenir.</p>

<h2>4. İptal</h2>
<p>Maçtan 24 saat öncesine kadar yerinden ücretsiz vazgeçebilirsin. Daha geç iptaller katılım oranını etkiler. Maç iptal olursa yerin kendiliğinden düşer.</p>

<h2>5. Cayma hakkı</h2>
<p>Ücretsiz yer ayırmada ödeme olmadığından iade söz konusu değildir. Ücretli hizmet açıldığında cayma hakkı ve istisnaları bu forma eklenecektir.</p>

<h2>6. Şikâyet ve uyuşmazlık</h2>
<p>Şikâyetlerin için ${CONTACT}. Uyuşmazlıklarda yerleşim yerindeki tüketici hakem heyeti ve tüketici mahkemeleri yetkilidir.</p>
`,
  },
};
