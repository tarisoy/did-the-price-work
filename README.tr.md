# did-the-price-work

**[Sayfayı aç](https://tarisoy.github.io/did-the-price-work/)**

Fiyatları değiştirdin, satışlar oynadı. Ne kadarı fiyattan? Haftalık satış tablonu tek bir sayfaya bırak. Sayfa, fiyatı değişen ürünleri fiyatı aynı kalanlarla karşılaştırır, kârın artıp artmadığını söyler ve cevap yalnızca şanstan ibaretse bunu da belirtir.

![Uydurma bir market örneğiyle sayfa: "Kâr arttı" yazan bir fiş, bunun ne kadar kesin olduğunu gösteren 50 nokta ve her ürün için sarı fiyat etiketleri](docs/page.png)

"Martta zam yaptık, %9 az sattık" cümlesi fiyatın ne yaptığını söylemez. Belki marttan sonra her şey az satıldı. Belki bu ürünlerin satışı zaten hep %9 oynuyor. Bu sayfa ikisine de bakar.

[English](README.md)

## Nasıl kullanılır?

1. [Sayfayı aç](https://tarisoy.github.io/did-the-price-work/) ya da [`index.html`](index.html) dosyasını indirip internetsiz aç.
2. Her ürün ve hafta için bir satırı olan bir `.csv` ya da `.xlsx` bırak; istersen hücreleri tablodan kopyalayıp yapıştır. Sütunlar: **hafta ya da tarih, ürün, adet, bir de fiyat ya da ciro**. **Birim maliyet** varsa daha iyi; fiyatlar mağazaya göre değişiyorsa **mağaza** da olsun.
3. Sayfanın sütunları doğru anlayıp anlamadığına bak ve fişi oku.

Fiyat değişikliklerini kendisi bulur. Günlük tabloyu haftalara toplar. En az 9 hafta, her değişikliğin olduğu sırada da fiyatı aynı kalan en az 8 ürün gerekir.

Tablon tarayıcıdan hiç çıkmaz. Sunucu ve hesap yoktur; sayfanın kodunda onu gönderen hiçbir şey de yoktur. `Content-Security-Policy` satırı, sayfanın kendi betiği dışında betik çalıştırmaz; başka bir sunucuya gidecek istekleri, formları, resimleri ve çerçeveleri engeller. Tarayıcı yalnızca dili saklar, o da sen seçersen.

## Ne yapar?

Kalıcı her fiyat değişikliği için, önceki ve sonraki en çok 13 haftanın haftalık adedini karşılaştırır. Kampanyalı ve stoksuz haftalar hesaba girmez. Eski fiyatla ne satılırdı sorusunun cevabı, değişiklikten önceki adedin, aynı sırada fiyatı aynı kalan ürünlerin başına gelenle oynatılmış hâlidir.

Bu ne kadar şaşabilir? Sayfa aynı hesabı, fiyatı *değişmeyen* ürünlerin şansıyla 1.000 kez yapar. Sonucu tek başına bu şans da açıklayabiliyorsa fişte "Henüz söylenemez" yazar. "Arttı" ya da "azaldı" demesi için 100 denemenin 95'i o tarafta olmalıdır.

Zammın hangi adet kaybından sonra zarara döndüğünü de gösterir: birim maliyet eski fiyatın %70'iyse, %10 zam satış %25 düşene kadar kazandırır.

## Ne kadar iyi çalışıyor?

Doğru cevap bilinsin diye, gerçek market satışları üzerinde uydurma fiyat değişiklikleriyle denendi. Adetler ve fiyatlar Walmart'tan; bu ürünler yöntem geliştirilirken kullanılmadı. Yaklaşık 1.000 denemenin her birinde bazı ürünlerin fiyatı kâğıt üstünde %10 artırıldı, satışları ya olduğu gibi bırakıldı ya da bilinen bir oranda düşürüldü.

| Fiyatı değişen ürün | Gerçekte olan | Sayfa: doğru | Sayfa: "söylenemez" | Sayfa: yanlış | Düz önce/sonra: yanlış |
|---|---|---|---|---|---|
| 1 | adet aynı, kâr arttı | %23 | %77 | %0,7 | %10 |
| 5 | adet aynı, kâr arttı | %46 | %54 | %0,1 | %2,5 |
| 20 | adet aynı, kâr arttı | %79 | %22 | %0 | %0,3 |
| 5 | adet −%10, kâr arttı | %22 | %78 | %0,2 | %10 |
| 20 | adet −%10, kâr arttı | %48 | %53 | %0 | %3,9 |
| 5 | adet −%35, kâr azaldı | %18 | %81 | %0,5 | %12 |
| 20 | adet −%35, kâr azaldı | %43 | %57 | %0,2 | %8,1 |

Adetteki gerçek değişim, denemelerin %92 ile %98'inde sayfanın gösterdiği aralığın içindeydi; %95 olması gerekir.

**Bunun anlamı:**

- Cevap verdiğinde cevap neredeyse hep doğru. Ama sık sık cevap vermez, tek ürün için ise neredeyse hiç vermez. Bu aşırı temkin değil, verinin durumudur: tek bir ürünün satışı 13 haftada hiçbir neden yokken yarı yarıya oynayabilir.
- **En iyi tahmini, düz önce/sonra karşılaştırmasından daha iyi değildir.** Bu veride 20 üründe ikisi de yaklaşık %6 şaştı. Sayfanın eklediği şey, tahminin ne kadar şaşabileceğidir.

Ayrıntılar, veriler ve ölçülmeyenler: [docs/accuracy.md](docs/accuracy.md) (İngilizce).

## Neyi bilemez?

- Aynı sırada yalnızca bu ürünlere başka bir şey olup olmadığını: bir reklam, daha iyi bir raf, fiyatını değiştiren bir rakip. Fiyatlar rastgele değişmez. Zammı, satışı zaten artan ürünlere yaptıysan sayfa o artışı fiyata yazar.
- Müşterilerin bir ürününden ötekine geçip geçmediğini. Karşılaştırdığı ürünlere geçtilerse zam, market için olduğundan kötü görünür.
- Değişiklikten 13 hafta sonrasında ne olacağını.

Seçme şansın varsa yeni fiyatı hangi ürünlerin ya da mağazaların alacağını kuraya bırak. O zaman ilk madde ortadan kalkar; sayfa sonucu yine aynı şekilde okur.

## Benzer çalışmalar

- Google'ın [CausalImpact](https://github.com/google/CausalImpact) paketi (R), aynı türden soruyu tek bir seri için, örneğin bir reklam için, daha güçlü bir modelle yanıtlar. R bilmek ve karşılaştırılacak serileri seçmek gerekir.
- İnternetteki fiyat esnekliği hesaplayıcıları iki fiyat ve iki miktar alır. Fiyat değişmeseydi ne olurdu diye sormaz.

## Üzerinde çalışmak

Node 22 ya da üstü yeter, bağımlılık yok.

```
npm test
npm run build
```

`npm run build`, `src/` ve `fonts/` klasörlerini `index.html` içine koyar. Testlerden biri bu dosyayı Chrome'da açar; Chrome yoksa atlanır. Tablon okunmazsa sütun adlarını ve uydurma bir satırı içeren bir kayıt aç, satışlarını paylaşma. Yeni bir dil, [`src/languages`](src/languages) içinde tek dosyadır.

MIT lisansı. Yazı tipleri [Anton](https://github.com/googlefonts/AntonFont) ve başka adla [Source Sans 3](https://github.com/adobe-fonts/source-sans)'ün bir bölümü (ikisi de SIL Open Font License).
