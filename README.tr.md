# Kulaktan Kulağa

**Aynı haberin farklı sürümlerini ver; kim kimden kopyalamış, yolda ne değişmiş, her değişiklik kaç kaynağa geçmiş gör.**

[English](README.md)

![İplerle bağlı teneke kutu telefonlar. Başlık: "3 metre yolda 13 metre oldu"; yanlış sayıyı taşıyan kutular kırmızı](docs/tr.png)

(Haber ve yayınlar uydurmadır.)

`index.html` dosyasını aç, kurulum yok. Metinler tarayıcından çıkmaz, yapay zekâ servisi kullanılmaz.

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

Yapay metinlerle yapılan ölçümde, kopya başına 2 değişiklik olduğunda doğru kaynağı %96 buldu; şüpheli diye işaretlemediği bağların hepsi doğruydu. **Gerçek haberlerde henüz ölçülmedi.** Ayrıntılar [İngilizce README](README.md) içinde.

## Neyi kanıtlamaz?

İp "büyük olasılıkla buradan alınmış" demektir; iki yayın aynı ajans metnini kullanmış olabilir. İlk kutu, verdiğin metinler içindeki ilk kaynaktır. Hangi sürümün doğru olduğunu bilemez; değişiklik bir düzeltme de olabilir.

Lisans: MIT.
