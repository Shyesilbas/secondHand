# Veritabanı Değişiklikleri ve Katalog Verisi

## Şemayı değiştirmek

Şema yalnızca [`src/main/resources/db/migration/`](../src/main/resources/db/migration/) altındaki SQL dosyalarıyla değişir. Uygulama açılışta yeni dosyaları kendisi çalıştırır (Flyway).

1. Klasördeki en büyük numarayı bulun ve bir fazlasıyla dosya açın: `V<N>__kisa_aciklama.sql` (iki alt çizgi).
2. SQL'i yazın, filtrelenen kolonlara ve foreign key'lere indeks ekleyin.
3. İlgili JPA entity'sini güncelleyin. İkisi uyuşmazsa uygulama açılmaz.
4. `mvn spring-boot:run` ile başlatıp Flyway loguna bakın.

Kurallar:

- **Eski dosyaya dokunulmaz.** Birleştirilmiş bir migration değiştirilmez ve silinmez; düzeltme yeni dosyayla yapılır ([neden](adr/0006-immutable-flyway-migrations.md)).
- **Eski numaralar tekrar kullanılmaz.** V2–V9, V11–V13 ve V24–V32 silinmiştir ama eski veritabanlarının geçmişinde durur.
- **Tekrar çalışsa da bozulmamalı:** `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`.
- **Para `DECIMAL(19, 4)` veya `NUMERIC(15, 2)` olur**, float ya da double olmaz. Anahtarlar `UUID` veya `BIGINT GENERATED ALWAYS AS IDENTITY`, zamanlar `TIMESTAMP` ya da `TIMESTAMP WITH TIME ZONE`.
- Henüz birleştirilmemiş bir dosyayı silip yeniden adlandırdıysanız önce `mvn clean` çalıştırın. Maven eski kopyayı `target/` içinde bırakır ve Flyway onu da uygular.

### Eski veritabanında checksum hatası

V1 ve V18 uygulandıktan sonra düzenlendi. Bu yüzden eski bir veritabanı ilk açılışta checksum hatası verir. Bir kez şunu çalıştırın, sonra uygulamayı normal başlatın:

```bash
mvn org.flywaydb:flyway-maven-plugin:11.7.2:repair -Dflyway.url=jdbc:postgresql://localhost:5433/secondhand -Dflyway.user=postgres -Dflyway.password=postgres -Dflyway.locations=filesystem:src/main/resources/db/migration
```

`prod` profilinde Flyway sıra dışı migration'ı reddeder. Geçmişi V1.1'i aşmış bir prod veritabanında repair'den sonra bir kez `SPRING_FLYWAY_OUT_OF_ORDER=true` ile başlatın.

Boş bir veritabanında bunların hiçbiri gerekmez.

## Katalog verisi yükleme

Marka, model, tür ve teknik özellikler [`src/main/resources/data/`](../src/main/resources/data/) altındaki JSON dosyalarından gelir ([dosya listesi](catalog-and-category-polymorphism.md#4-katalog-json-verisi)). Yalnızca siz isteyince yüklenir:

```bash
./scripts/start_all.sh --seed=vehicle,electronics
APP_SEED=all mvn spring-boot:run
```

| Key | Ne yükler |
| :--- | :--- |
| `attributes`, `books`, `clothing`, `electronics`, `realestate`, `sports`, `vehicle` | Tek bir katalog |
| `listing` | Yukarıdakilerin hepsi |
| `agreements` | Sözleşme metinleri |
| `all` | Hepsi: `listing` ve `agreements` |
| `listings-generate`, `listings-clean` | Deneme ilanları; yalnızca adıyla çağrılır (aşağıda) |

Komut tekrar çalıştırılabilir: var olan satırlar güncellenir, yenileri eklenir. Yanlış key verilirse uygulama açılmaz ve geçerli key'leri yazar. Şehir ve ilçeler ayrıdır; her açılışta kendiliğinden Redis'e yüklenir.

### Bilinmesi gerekenler

- Her key kendi transaction'ında çalışır. Biri hata verirse o katalog geri alınır ve uygulama `Catalog seed failed [key]` ile durur.
- JSON'dan silinen satır, hiçbir ilan kullanmıyorsa veritabanından da silinir. Kullanılıyorsa kalır.
- Tekrarlayan eski satırları birleştirip ilanları yeni satıra taşımak ayrı bir ayardır: `app.seed.merge-legacy-duplicates=true`. Hangi satırın nereye taşınacağı `*DataInitializer` sınıflarındaki `RETIRED_*` listelerindedir.
- Katalog cache'i yükleme sonunda temizlenir.

Kod girişleri: [`CatalogSeedStartupRunner`](../src/main/java/com/serhat/secondhand/core/seed/CatalogSeedStartupRunner.java) key'leri çalıştırır; her katalog bir `SeedTask`'tir. JSON okuma `SeedJsonReader`, sözlük tabloları `LookupSeeder`, silme [`CatalogLegacyPruner`](../src/main/java/com/serhat/secondhand/core/seed/CatalogLegacyPruner.java) içindedir. Yeni katalog ekleme adımları `catalog-vertical-playbook` skill'indedir.

### Geliştirme ilanları

`listings-generate` deneme ilanları üretir, `listings-clean` yalnızca bunları siler. İkisi de sadece `local` profilinde vardır. Kategori başına adetler [`application-local.yml`](../src/main/resources/application-local.yml) içindeki `app.listing-generator.*` ayarlarıdır; `0` o kategoriyi atlar.
