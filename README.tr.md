# Kulaktan Kulağa

**Aynı haberin farklı sürümlerini ver; kim kimden kopyalamış, yolda ne değişmiş, her değişiklik kaç kaynağa geçmiş gör.**

**[Siteyi aç](https://ustaz34.github.io/kulaktan-kulaga/)** · [English](README.md)

![İplerle bağlı teneke kutu telefonlar. Başlık: "3 metre yolda 13 metre oldu"; yanlış sayıyı taşıyan kutular kırmızı](docs/tr.png)

(Haber ve yayınlar uydurmadır.)

## Kendi kendine çalışan site

Bir robot saatte birkaç kez Türk haber sitelerinin RSS'lerini okur, aynı olayı anlatan haberleri eşleştirir ve karşılaştırır. Siteyi açan, günün haberlerini hazır bulur: kaç site aynı metni kullanmış, hangi kelime ya da sayı yolda değişmiş.

Robot GitHub Actions'ta çalışır (`robot/`), sunucu gerekmez. Site, depo ayarlarında **Settings → Pages → Source: GitHub Actions** seçilince yayına girer. robots.txt kurallarına uyar, erişimi reddeden siteleri zorlamaz. Haber metinleri yayımlanmaz; yalnızca bağlantılar, saatler ve değişen cümlelerden kısa parçalar gösterilir. Kaynak listesi: `robot/feeds.json`.

`robot/check.js`, okunan gerçek haberlerin kopyalarına bilerek yanlış yerleştirip kaçının bulunduğunu sayar; güncel sonuç sitede görünür. 29 Aralık 2026: değişen sayı %92, tersine dönen anlam %99, kaybolan şüphe %88, "bazı"dan "tüm"e %93; zararsız değiştirilen 400 kopyada 2 yanlış alarm.

## Diğer kullanım yolları

**Eklenti haberleri kendisi bulur.** Bir olay yaz ya da bir haber sayfasında düğmeye bas. Haberleri arar, aynı olayı anlatan en çok 14 haberi açıp okur ve haritayı çizer.

1. [Kodu indir](https://github.com/ustaz34/kulaktan-kulaga/archive/refs/heads/main.zip) ve zip'i aç.
2. `chrome://extensions` adresinde **Geliştirici modu**nu aç, **Paketlenmemiş öğe yükle**'ye basıp `extension` klasörünü seç.
3. Eklentinin düğmesine bas. İlk aramada sitelere erişim izni ister; izin olmadan haber açılamaz.

![Eklenti: haritanın üstünde arama kutusu](docs/extension.png)

**Sayfa, yapıştırdığın metinlerle çalışır.** `index.html` dosyasını aç, kurulum yok. Sıradan bir sayfanın başka siteleri okumasına izin verilmediği için kendisi arama yapamaz.

Yapay zekâ servisi ya da bize ait bir sunucu yok. Eklenti, arama sözcüklerini Bing Haberler'e (RSS) gönderir ve çıkan haberleri çerezlerin olmadan açar; hiçbir şey saklamaz.

## Ne gösterir?

- **Soyağacı:** Hangi metin büyük olasılıkla hangisinden alınmış. Şüpheli bağlar ve ikinci kaynaklar ayrıca işaretlenir.
- **Yayılma:** Oynat; haberin ve içindeki her yanlışın kutudan kutuya gidişini izle.
- **Değişenler:** Sayılar (3 → 13), tersine dönen anlam (*yasaklanmadı* → *yasaklandı*), kaybolan şüphe ("olabilir", "yaklaşık"), "bazı" → "tüm", değişen alıntı, silinen kaynak.
- **Cümlenin yolculuğu:** Bir cümleye tıkla, önceki bütün hâllerini gör.
- **Dürüst çubuklar:** Aynı sayı her kaynakta, sıfırdan başlayan ölçekle. "400'den 500'e çıkarak yüzde 50 arttı" gibi hesaplar da denetlenir.

## İşin ince yerleri

- **Aynı yanlışı paylaşanlar akrabadır.** Kopyalar birbirine çok benzediği için genel benzerlik az şey söyler. İki metin de 3 yerine 13 diyorsa aynı koldandır.
- **Benzemek kopyalamak değildir.** Aynı basın toplantısındaki iki muhabir aynı sözü yazar; tırnak içi bu yüzden az sayılır.
- **Tek hece anlamı çevirir.** *yasaklandı* ile *yasaklanmadı*yı aynı kelime sayan bir karşılaştırma en büyük değişikliği kaçırır.
- **Saat yoksa yön çoğunlukla bilinemez;** sayfa bunu açıkça söyler.

## Ne kadar iyi?

Yapay metinlerle yapılan ölçümde, kopya başına 2 değişiklik olduğunda doğru kaynağı %96 buldu; şüpheli diye işaretlemediği bağların hepsi doğruydu. Gerçek haberde yalnızca küçük bir deneme yapıldı: bir depremi anlatan beş Türkçe haberin (Aralık 2026) metni, saati ve kaynağı doğru okundu, sahte değişiklik çıkmadı, hepsinin aynı kurumu kaynak gösterdiği bulundu. Ayrıntılar [İngilizce README](README.md) içinde.

## Neyi kanıtlamaz?

İp "büyük olasılıkla buradan alınmış" demektir; iki yayın aynı ajans metnini kullanmış olabilir. İlk kutu, verdiğin metinler içindeki ilk kaynaktır. Hangi sürümün doğru olduğunu bilemez; değişiklik bir düzeltme de olabilir.

Lisans: MIT.
