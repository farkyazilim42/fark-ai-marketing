import type { ReportDateRange, ReportPayload } from "../types";
import { formatReportDate, normalizeYmd, todayYmd, ymdToTr } from "./dates";

/** Eski sürümün varsayılan örnek cari kodları. Seçim değil, filtre sayılmaz. */
const LEGACY_SAMPLE_CARI_KODLARI = ["SIVAS", "CARSI", "YA", "KB"];

export function normalizeCariSelection(codes: unknown): string[] {
  if (!Array.isArray(codes) || codes.length === 0) return [];
  const list = codes.map((code) => String(code));
  const legacy =
    list.length === LEGACY_SAMPLE_CARI_KODLARI.length &&
    LEGACY_SAMPLE_CARI_KODLARI.every((kod) => list.includes(kod));
  return legacy ? [] : list;
}

export function resolveRange(range?: ReportDateRange): ReportDateRange {
  const today = todayYmd();
  const baslangic = normalizeYmd(range?.baslangic || "", today);
  const bitis = normalizeYmd(range?.bitis || "", baslangic);
  return { baslangic, bitis };
}

export function emptyReportPayload(
  range: ReportDateRange | undefined,
  banner: string | null,
): ReportPayload {
  const { baslangic, bitis } = resolveRange(range);
  const same = baslangic === bitis;
  return {
    source: "empty",
    banner,
    bannerLevel: banner ? "error" : undefined,
    dateLabel: same
      ? formatReportDate(new Date(`${baslangic}T12:00:00`))
      : `${ymdToTr(baslangic)} – ${ymdToTr(bitis)}`,
    shortDate: same ? ymdToTr(baslangic) : `${ymdToTr(baslangic)} – ${ymdToTr(bitis)}`,
    baslangic,
    bitis,
    groups: [],
    products: [],
    cariler: [],
    quantities: [],
  };
}
