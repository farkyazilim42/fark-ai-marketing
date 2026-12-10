const PLACEHOLDER_QUERIES = {
  anaGruplar: `-- Ana gruplar (beklenen kolonlar: kod, ad, yaspasta [0/1])
SELECT
  agrkod AS kod,
  agradi AS ad,
  CASE WHEN agradi LIKE N'%Yaşpasta%' OR agradi LIKE N'%Yaspasta%' THEN 1 ELSE 0 END AS yaspasta
FROM STOK_ANA_GRUPLARI
ORDER BY agradi;`,

  urunler: `-- Ürünler + görsel anahtarı (beklenen: kod, ad, grup_kod, image_key, numara_pasta [0/1])
SELECT
  sto_kod AS kod,
  sto_isim AS ad,
  sto_anagrup_kod AS grup_kod,
  COALESCE(sto_resim_url, sto_kod) AS image_key,
  CASE WHEN sto_isim LIKE N'%No %' OR sto_isim LIKE N'% No%' THEN 1 ELSE 0 END AS numara_pasta
FROM STOKLAR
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
