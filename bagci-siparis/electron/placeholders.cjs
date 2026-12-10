const PLACEHOLDER_QUERIES = {
  anaGruplar: `-- Ana gruplar — Mikro (beklenen: kod, ad, yaspasta [0/1])
SELECT
  agrkod AS kod,
  agradi AS ad,
  CASE WHEN agradi LIKE N'%Yaşpasta%' OR agradi LIKE N'%Yaspasta%' THEN 1 ELSE 0 END AS yaspasta
FROM STOK_ANA_GRUPLARI
ORDER BY agradi;`,

  urunler: `-- Stoklar + Mikro görsel (beklenen kolonlar:
--   kod, ad, grup_kod, numara_pasta [0/1],
--   image | image_src | image_url | image_path | resim | sto_resim → binary/base64 VEYA URL/yol)
-- Yaşpasta: aynı ürün adı + N0/N1/N2/N3 (ayrı stok kodu veya boy kolonu) raporda tek ürün + boy satırları olur.
-- Görsel kolonunu kendi Mikro şemanıza göre seçin (ör. STOK_RESIMLERI join).
SELECT
  sto_kod AS kod,
  sto_isim AS ad,
  sto_anagrup_kod AS grup_kod,
  CASE WHEN sto_isim LIKE N'%No %' OR sto_isim LIKE N'% No%' THEN 1 ELSE 0 END AS numara_pasta,
  CAST(NULL AS varbinary(max)) AS image
FROM STOKLAR
-- LEFT JOIN STOK_RESIMLERI sr ON sr.sto_kod = STOKLAR.sto_kod
WHERE sto_pasif_fl = 0
ORDER BY sto_isim;`,

  cariler: `-- Sipariş carileri / şubeler — Mikro (beklenen: kod, ad)
SELECT
  cari_kod AS kod,
  cari_unvan1 AS ad
FROM CARI_HESAPLAR
WHERE cari_hareket_tipi = 0
ORDER BY cari_unvan1;`,

  siparisMiktarlari: `-- Sipariş miktarları (beklenen: urun_kod, boy, cari_kod, miktar)
-- YALNIZ AÇIK (OPEN) siparişler — kapanmış / kapalı siparişler HARİÇ.
-- Tarih aralığı parametreleri (uygulama doldurur): @baslangic, @bitis (date)
-- Mikro kapanış kolonunu kendi şemanıza göre düzeltin (örnek: sth_kapat_fl = 0).
SELECT
  sth_stok_kod AS urun_kod,
  NULLIF(LTRIM(RTRIM(sth_boy)), '') AS boy,
  sth_cari_kodu AS cari_kod,
  SUM(sth_miktar) AS miktar
FROM STOK_HAREKETLERI
WHERE sth_tip = 1 /* sipariş */
  AND ISNULL(sth_kapat_fl, 0) = 0 /* açık sipariş */
  AND sth_tarih >= @baslangic
  AND sth_tarih < DATEADD(day, 1, @bitis)
GROUP BY sth_stok_kod, sth_boy, sth_cari_kodu;`,
};

module.exports = { PLACEHOLDER_QUERIES };
