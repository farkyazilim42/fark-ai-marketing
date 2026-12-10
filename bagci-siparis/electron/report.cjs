const {
  mapAnaGruplar,
  mapUrunler,
  mapCariler,
  linesFromOrderRows,
  columnNames,
} = require("./sql.cjs");

/** Eski sürümün varsayılan örnek cari kodları. Seçim değil, filtre sayılmaz. */
const LEGACY_SAMPLE_CARI_KODLARI = ["SIVAS", "CARSI", "YA", "KB"];

const GUNLER = [
  "PAZAR",
  "PAZARTESİ",
  "SALI",
  "ÇARŞAMBA",
  "PERŞEMBE",
  "CUMA",
  "CUMARTESİ",
];

function formatReportDate(date) {
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const y = date.getFullYear();
  return `${d}.${m}.${y} · ${GUNLER[date.getDay()]}`;
}

function todayYmd(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function normalizeDateInput(value, fallback) {
  const s = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return fallback;
}

function resolveRange(range = {}) {
  const baslangic = normalizeDateInput(range.baslangic, todayYmd());
  const bitis = normalizeDateInput(range.bitis, baslangic);
  return { baslangic, bitis };
}

function trDate(ymd) {
  const [y, m, d] = ymd.split("-");
  return `${d}.${m}.${y}`;
}

function rangeLabel(baslangic, bitis) {
  if (baslangic === bitis) {
    return formatReportDate(new Date(`${baslangic}T12:00:00`));
  }
  return `${trDate(baslangic)} – ${trDate(bitis)}`;
}

function shortDateFromRange(baslangic, bitis) {
  if (baslangic === bitis) return trDate(baslangic);
  return `${trDate(baslangic)} – ${trDate(bitis)}`;
}

function normalizeCariSelection(codes) {
  if (!Array.isArray(codes) || codes.length === 0) return [];
  const list = codes.map((code) => String(code));
  const legacy =
    list.length === LEGACY_SAMPLE_CARI_KODLARI.length &&
    LEGACY_SAMPLE_CARI_KODLARI.every((kod) => list.includes(kod));
  return legacy ? [] : list;
}

function shortSqlError(error) {
  const message =
    error instanceof Error ? error.message : String(error || "SQL hatası");
  const oneLine = message.replace(/\s+/g, " ").trim() || "SQL hatası";
  if (oneLine.length <= 160) return oneLine;
  return `${oneLine.slice(0, 157)}…`;
}

function toProcDate(ymd) {
  if (ymd instanceof Date && !Number.isNaN(ymd.getTime())) {
    const y = ymd.getFullYear();
    const m = String(ymd.getMonth() + 1).padStart(2, "0");
    const d = String(ymd.getDate()).padStart(2, "0");
    return `${y}${m}${d}`;
  }
  const compact = String(ymd || "").replace(/-/g, "");
  return /^\d{8}$/.test(compact) ? compact : "";
}

function emptyReport(baslangic, bitis, banner) {
  return {
    source: "empty",
    banner,
    bannerLevel: "error",
    dateLabel: rangeLabel(baslangic, bitis),
    shortDate: shortDateFromRange(baslangic, bitis),
    baslangic,
    bitis,
    groups: [],
    products: [],
    cariler: [],
    quantities: [],
  };
}

function shell(baslangic, bitis) {
  return {
    dateLabel: rangeLabel(baslangic, bitis),
    shortDate: shortDateFromRange(baslangic, bitis),
    baslangic,
    bitis,
  };
}

/**
 * Rapor, sipariş prosedürünün satırlarından kurulur.
 * Grup, yalnızca o aralıkta açık siparişi varsa görünür.
 * Cari sütunları siparişteki adlardır.
 */
function assembleReport({
  orderRows,
  miktarRows,
  grupRows,
  urunRows,
  cariRows,
  baslangic,
  bitis,
}) {
  const rows = orderRows || miktarRows || [];
  const lines = linesFromOrderRows(rows);
  const grupByKod = new Map(
    mapAnaGruplar(grupRows || []).map((group) => [group.kod, group]),
  );
  const urunByKod = new Map(
    mapUrunler(urunRows || []).map((product) => [product.kod, product]),
  );
  const cariByKod = new Map(
    mapCariler(cariRows || []).map((cari) => [cari.kod, cari]),
  );

  const groups = new Map();
  const products = new Map();
  const cariler = new Map();
  const quantities = [];
  let missingGroup = 0;

  for (const line of lines) {
    const stock = urunByKod.get(line.urunKod);
    const urunAd =
      line.urunAd && line.urunAd !== line.urunKod
        ? line.urunAd
        : stock?.ad || line.urunAd || line.urunKod;
    let grupKod = line.grupKod || stock?.grupKod || "";
    let grupAd = line.grupAd || "";
    const known = grupByKod.get(grupKod);
    if ((!grupAd || grupAd === grupKod) && known?.ad) grupAd = known.ad;
    if (!grupAd) grupAd = grupKod;
    if (!grupKod) {
      missingGroup += 1;
      continue;
    }
    const [group] = mapAnaGruplar([
      {
        kod: grupKod,
        ad: grupAd,
        yaspasta:
          known?.yaspasta ||
          /ya[sş]pasta/i.test(grupAd) ||
          /ya[sş]pasta/i.test(grupKod)
            ? 1
            : 0,
      },
    ]);
    if (!groups.has(group.kod)) groups.set(group.kod, group);

    const imageSrc = line.imageSrc || stock?.imageSrc || null;
    if (!products.has(line.urunKod)) {
      products.set(line.urunKod, {
        kod: line.urunKod,
        ad: urunAd,
        grupKod: group.kod,
        imageKey: line.urunKod,
        imageSrc,
        numaraPasta: line.numaraPasta || Boolean(stock?.numaraPasta),
      });
    } else if (!products.get(line.urunKod).imageSrc && imageSrc) {
      products.get(line.urunKod).imageSrc = imageSrc;
    }

    const cariAd =
      line.cariAd && line.cariAd !== line.cariKod
        ? line.cariAd
        : cariByKod.get(line.cariKod)?.ad || line.cariAd || line.cariKod;
    if (!cariler.has(line.cariKod)) {
      cariler.set(line.cariKod, { kod: line.cariKod, ad: cariAd });
    }
    quantities.push({
      urunKod: line.urunKod,
      boy: line.boy,
      cariKod: line.cariKod,
      miktar: line.miktar,
    });
  }

  const notes = [];
  let bannerLevel = "info";
  if (rows.length > 0 && lines.length === 0) {
    const cols = columnNames(rows).slice(0, 12).join(", ");
    notes.push(
      `Sipariş sorgusu ${rows.length} satır döndürdü; ürün, cari veya miktar okunamadı. Kolonlar: ${cols}`,
    );
    bannerLevel = "error";
  } else if (lines.length > 0 && groups.size === 0) {
    notes.push("Sipariş satırı var; ana grup kolonu okunamadı.");
    bannerLevel = "error";
  } else if (groups.size === 0) {
    notes.push("Bu tarih aralığında açık sipariş yok.");
  } else if (missingGroup > 0) {
    notes.push("Bazı satırlarda ana grup kolonu yok.");
    bannerLevel = "info";
  }

  const hasOrders = groups.size > 0 && products.size > 0;
  return {
    source: hasOrders ? "sql" : "empty",
    banner: notes.length > 0 ? notes.join(" ") : null,
    bannerLevel: notes.length > 0 ? bannerLevel : undefined,
    ...shell(baslangic, bitis),
    groups: [...groups.values()],
    products: [...products.values()],
    cariler: [...cariler.values()],
    quantities,
  };
}

module.exports = {
  LEGACY_SAMPLE_CARI_KODLARI,
  formatReportDate,
  resolveRange,
  normalizeCariSelection,
  shortSqlError,
  emptyReport,
  assembleReport,
  toProcDate,
};
