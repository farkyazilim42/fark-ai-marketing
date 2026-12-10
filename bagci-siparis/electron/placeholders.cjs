const PLACEHOLDER_QUERIES = {
  anaGruplar: `-- Ana gruplar (beklenen kolonlar: kod, ad, yaspasta [0/1])
SELECT
  agrkod AS kod,
  agradi AS ad,
  CASE WHEN agradi LIKE N'%Yaşpasta%' OR agradi LIKE N'%Yaspasta%' THEN 1 ELSE 0 END AS yaspasta
FROM STOK_ANA_GRUPLARI
ORDER BY agradi;`,

  urunler: `-- Ürünler + Mikro görsel (beklenen kolonlar:
--   kod, ad, grup_kod, numara_pasta [0/1],
--   image | image_src | image_url | image_path | resim | sto_resim  → binary/base64 VEYA URL/yol)
-- Görsel kolonunu kendi Mikro şemanıza göre seçin (ör. STOK_RESIMLERI join).
SELECT
  sto_kod AS kod,
  sto_isim AS ad,
  sto_anagrup_kod AS grup_kod,
  CASE WHEN sto_isim LIKE N'%No %' OR sto_isim LIKE N'% No%' THEN 1 ELSE 0 END AS numara_pasta,
  -- Örnek A: dosya yolu / URL
  -- sto_resim_yolu AS image_path
  -- Örnek B: binary (varbinary) → uygulama data URL yapar
  -- sr.resim AS image
  CAST(NULL AS varbinary(max)) AS image
FROM STOKLAR
-- LEFT JOIN STOK_RESIMLERI sr ON sr.sto_kod = STOKLAR.sto_kod
WHERE sto_pasif_fl = 0
ORDER BY sto_isim;`,

  cariler: `-- Sipariş carileri / şubeler (beklenen: kod, ad)
SELECT
  cari_kod AS kod,
  cari_unvan1 AS ad
FROM CARI_HESAPLAR
WHERE cari_hareket_tipi = 0
ORDER BY cari_unvan1;`,

  siparisMiktarlari: `-- Sipariş miktarları (beklenen: urun_kod, boy, cari_kod, miktar)
SELECT
  sth_stok_kod AS urun_kod,
  NULLIF(LTRIM(RTRIM(sth_boy)), '') AS boy,
  sth_cari_kodu AS cari_kod,
  SUM(sth_miktar) AS miktar
FROM STOK_HAREKETLERI
WHERE sth_tip = 1
  AND sth_tarih = CAST(GETDATE() AS date)
GROUP BY sth_stok_kod, sth_boy, sth_cari_kodu;`,
};

module.exports = { PLACEHOLDER_QUERIES };
