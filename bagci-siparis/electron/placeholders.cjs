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

  siparisMiktarlari: `-- Sipariş operasyonları. @baslangic ve @bitis yyyymmdd (uygulama doldurur).
-- Bayraklar açık sipariş çağrısıyla aynıdır; şema uydurulmaz.
-- Sonuç kolonları: msg_S_0078 ürün kodu, msg_S_0870 ürün adı, msg_S_4559 ana grup,
-- msg_S_0200 cari kodu, msg_S_0201 cari adı, msg_S_0165 miktar, JPEG resim (FFD8FFE0 veya \\I).
EXEC dbo.sp_SiparisOperasyonlari
  0,
  @baslangic,
  @bitis,
  0, 0, 1, 0, 0, 1, N'', 1, N'', 0, 1, 0, 1, 0, N'0', 0`,
};

function normalizeSiparisQuery(sql) {
  const text = String(sql || "");
  if (/STOK_HAREKETLERI/i.test(text) && /sth_stok_kod|sth_kapat_fl/i.test(text)) {
    return PLACEHOLDER_QUERIES.siparisMiktarlari;
  }
  return text.replace(
    /(exec\s+dbo\.sp_SiparisOperasyonlari\s+0\s*,\s*)N?'?\d{8}'?(\s*,\s*)N?'?\d{8}'?/i,
    "$1@baslangic$2@bitis",
  );
}

module.exports = { PLACEHOLDER_QUERIES, normalizeSiparisQuery };
