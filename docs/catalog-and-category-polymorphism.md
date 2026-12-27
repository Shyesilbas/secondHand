# Kategoriler ve katalog

Altı ilan kategorisinin (emlak, araç, elektronik, giyim, kitap, spor) nasıl saklandığını, ilanın hangi kontrollerden geçtiğini ve marka/model verisinin nereden geldiğini anlatır. Modül özeti: [listing/README.md](../src/main/java/com/serhat/secondhand/listing/README.md).

## 1. Veri modeli

Ortak alanlar (başlık, fiyat, konum, satıcı) `listings` tablosundadır. Her kategorinin kendi alanları ayrı bir tabloda durur ve aynı id ile bağlanır. Kodda bunlar `Listing` ve alt sınıflarıdır: `VehicleListing`, `ElectronicListing`, `RealEstateListing`, `ClothingListing`, `BooksListing`, `SportsListing`. Tablolar: [veri modeli](data-model-and-er-diagram.md#3-kategori-tabloları).

## 2. İlan oluşturma ve güncelleme

Akış bütün kategorilerde aynıdır ve [`AbstractListingService`](../src/main/java/com/serhat/secondhand/listing/application/category/AbstractListingService.java) içindedir; kategori servisleri yalnızca kendilerine özel adımları doldurur.

**Oluşturma:** kısıtlama kontrolü → satıcı → adet → marka/model gibi katalog kayıtlarını bulma → doğrulama → kaydetme → stok kaydı (adet verilmezse 1).

**Güncelleme (`standardUpdate`):** ilan bu kullanıcının mı → düzenlenebilir mi (`INVALID_LISTING_STATUS`) → stok → katalog kayıtları → doğrulama → kaydetme.

Güncellemede ilan doğrulamadan önce değiştirildiği için hata çıkarsa transaction geri alınır ([nasıl](error-handling-and-contract-architecture.md#3-hata-ve-transaction)).

## 3. Doğrulama

[`ListingValidationEngine`](../src/main/java/com/serhat/secondhand/listing/validation/common/ListingValidationEngine.java) ilk hatada durur:

1. Konum: il, ilçe ve mahalle gerçekten var mı (`LocationValidator`), bu kategoride hangisi zorunlu (`ListingLocationPolicy`).
2. Kategorinin kendi kontrolleri: önce geçersiz alanlar temizlenir, sonra kurallar denenir.
3. Katalogda tanımlı ek özellikler (`ListingAttributeValidator`).

| Kategori | Kontroller |
| :--- | :--- |
| Araç | `VehicleRequiredFieldsValidator`, `VehicleHierarchyValidator`, `VehicleTypeRulesValidator` |
| Elektronik | `ElectronicRequiredFieldsValidator`, `ElectronicHierarchyValidator`, `ElectronicTypeRulesValidator` |
| Giyim | `ClothingTypeRulesValidator` |
| Emlak | `RealEstateTypeRulesValidator` |
| Kitap | `BooksRequiredFieldsValidator`, `BooksHierarchyValidator` |
| Spor | `SportsRequiredFieldsValidator`, `SportsHierarchyValidator` |

`Hierarchy` kontrolleri seçilen modelin seçilen markaya ait olduğuna bakar. `TypeRules` kontrolleri hangi alanın hangi tipte zorunlu olduğunu koddan değil katalog verisinden okur; yeni bir tip için `if` yazılmaz.

## 4. Katalog JSON verisi

Veri [`src/main/resources/data/`](../src/main/resources/data/) altındadır:

| Yol | İçerik |
| :--- | :--- |
| `vehicles/` | 4 tip, 72 marka, marka başına model dosyaları |
| `electronics/` | 19 tip, 80 marka, tip klasörlerinde marka başına model dosyaları |
| `clothing/` | 59 tip, 100 marka |
| `books/` | Tür, dil, format ve eser kataloğu |
| `realestate/` | Tipler, ilan tipleri, ısıtma, özellikler |
| `sports/` | 29 branş, 163 ekipman tipi |
| `common/` | Konumlar (81 il), beden sistemleri, kondisyon adları |
| `attributes/` | Kategorilere göre ek özellikler |
| `listing-generator/` | Geliştirme ilanlarının fotoğraf ve fiyat verisi |

Verinin kaynakları: [araç](../src/main/java/com/serhat/secondhand/listing/.docs/knowledge/vehicle-catalog-sources.md) · [elektronik](../src/main/java/com/serhat/secondhand/listing/.docs/knowledge/electronics-catalog-sources.md).

**Dosyalarda tekrar yazılmayanlar:**

- Model dosyasında marka ve tip yazılmaz; `phones/xiaomi.json` yolu ikisini de söyler.
- Elektronikte "marka + model" araması kendiliğinden eklenir; `aliases` yalnızca başka adlar içindir.
- `electronics/other.json` ("Diğer Model") bütün elektronik tiplerine eklenir.
- Araç motorları ayrı liste değildir; her motor `versions` içinde bir satırdır.
- Birden çok tipe ait özellik bir kez yazılır, tipleri `scopes` ile sayılır.
- Kondisyon adları `common/conditions.json` içindedir.

**Yükleme:** her kategorinin bir `SeedTask` sınıfı vardır. Veride tanımsız bir tip ya da marka varsa yükleme durur. Komutlar: [seed kılavuzu](database-migration-and-seeding-guide.md#katalog-verisi-yükleme).

**Cache:** Katalog listeleri `catalog:enums` altında tutulur ([`CatalogBundleService`](../src/main/java/com/serhat/secondhand/listing/application/catalog/CatalogBundleService.java)) ve seed bitince silinir. Her kategorinin listesini kendi `CatalogSection` sınıfı hazırlar. Konumlar Redis'te `v6:catalog:locations:*` anahtarlarındadır; Redis okunamazsa JSON dosyasından okunur. Bu yapıyı değiştirirseniz `v6` sürümünü artırın.

## 5. Kategoriye özel bilgiler

| Kategori | Yapı |
| :--- | :--- |
| Araç | Tip → marka → model → nesil → versiyon ve donanım paketi |
| Elektronik | Modelin özellikleri, renkleri ve varyantları |
| Emlak | Alanlar tipe göre değişir; detayda yaklaşık konum haritası |
| Kitap | Eser ve baskı; ISBN-13 kontrol edilir (`BOOK_ISBN_INVALID`) |
| Giyim | Tipe göre beden sistemi |

Araç, elektronik ve kitapta seçilen katalog kaydının özellikleri ilana kopyalanır (`VehicleSpecSnapshotter`, `ElectronicSpecSnapshotter`, `BooksEditionSnapshotter`); katalog sonradan değişse de eski ilan bozulmaz.

## 6. Ekleme

- **Marka, model ya da tip:** ilgili JSON'u düzenleyin, `--app.seed=<key>` ile yükleyin. JSON'dan çıkan kayıt, hiçbir ilan kullanmıyorsa silinir.
- **Yeni kategori:** `Listing` alt sınıfı, tablo için Flyway migration, `AbstractListingService`'ten türeyen servis, kontroller, `SeedTask` ve JSON gerekir. Adımlar `catalog-vertical-playbook` skill'indedir.
