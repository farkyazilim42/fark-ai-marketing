import type { AnaGrup, Cari, SiparisSatir, Urun } from "../types";

export const MOCK_CARILER: Cari[] = [
  { kod: "SIVAS", ad: "SİVAS CADDESİ ŞUBE" },
  { kod: "CARSI", ad: "ÇARŞI ŞUBE" },
  { kod: "YA", ad: "YA ŞUBE" },
  { kod: "KB", ad: "KB ŞUBE" },
];

export const MOCK_GROUPS: AnaGrup[] = [
  { kod: "yas-pasta", ad: "Yaşpasta", renkSinifi: "yas", yaspasta: true },
  { kod: "kuru-pasta", ad: "Kuru Pasta", renkSinifi: "kuru", yaspasta: false },
  { kod: "borek", ad: "Börek", renkSinifi: "borek", yaspasta: false },
  { kod: "pogaca", ad: "Poğaça", renkSinifi: "pogaca", yaspasta: false },
];

export const MOCK_PRODUCTS: Urun[] = [
  { kod: "turta", ad: "Siyah Soslu Turta", grupKod: "yas-pasta", imageKey: "turta" },
  { kod: "inci", ad: "Siyah İnci", grupKod: "yas-pasta", imageKey: "inci" },
  { kod: "cilek", ad: "Çilek Soslu", grupKod: "yas-pasta", imageKey: "cilek" },
  { kod: "meyve", ad: "Meyveli Pastalık", grupKod: "yas-pasta", imageKey: "meyve" },
  { kod: "antep", ad: "Soslu Antep Fıstıklı", grupKod: "yas-pasta", imageKey: "antep" },
  { kod: "mevsim", ad: "4 Mevsim", grupKod: "yas-pasta", imageKey: "mevsim" },
  { kod: "findik", ad: "Kırık Fındıklı Parça", grupKod: "yas-pasta", imageKey: "findik" },
  { kod: "cizgi", ad: "Çilekli Beyaz Çizgili", grupKod: "yas-pasta", imageKey: "cizgi" },
  { kod: "frambuaz", ad: "Kakaolu Frambuaz Soslu", grupKod: "yas-pasta", imageKey: "frambuaz" },
  { kod: "0-meyve", ad: "0 No Meyveli", grupKod: "yas-pasta", imageKey: "dilim-meyve", numaraPasta: true },
  { kod: "0-ciko", ad: "0 No Çikolatalı", grupKod: "yas-pasta", imageKey: "dilim-ciko", numaraPasta: true },
  { kod: "1-meyve", ad: "1 No Meyveli", grupKod: "yas-pasta", imageKey: "dilim-meyve", numaraPasta: true },
  { kod: "1-ciko", ad: "1 No Çikolatalı", grupKod: "yas-pasta", imageKey: "dilim-ciko", numaraPasta: true },
  { kod: "2-meyve", ad: "2 No Meyveli", grupKod: "yas-pasta", imageKey: "dilim-meyve", numaraPasta: true },
  { kod: "2-ciko", ad: "2 No Çikolatalı", grupKod: "yas-pasta", imageKey: "dilim-ciko", numaraPasta: true },
  { kod: "3-meyve", ad: "3 No Meyveli", grupKod: "yas-pasta", imageKey: "dilim-meyve", numaraPasta: true },
  { kod: "3-ciko", ad: "3 No Çikolatalı", grupKod: "yas-pasta", imageKey: "dilim-ciko", numaraPasta: true },
  { kod: "kurabiye", ad: "Un Kurabiyesi", grupKod: "kuru-pasta", imageKey: "kurabiye" },
  { kod: "ceviz", ad: "Cevizli Kurabiye", grupKod: "kuru-pasta", imageKey: "ceviz" },
  { kod: "acibadem", ad: "Acıbadem", grupKod: "kuru-pasta", imageKey: "acibadem" },
  { kod: "tuzlu", ad: "Tuzlu Kurabiye", grupKod: "kuru-pasta", imageKey: "tuzlu" },
  { kod: "browni", ad: "Browni Dilim", grupKod: "kuru-pasta", imageKey: "browni" },
  { kod: "su", ad: "Su Böreği", grupKod: "borek", imageKey: "su" },
  { kod: "sigara", ad: "Sigara Böreği", grupKod: "borek", imageKey: "sigara" },
  { kod: "kol", ad: "Kol Böreği", grupKod: "borek", imageKey: "kol" },
  { kod: "peynir", ad: "Peynirli Börek", grupKod: "borek", imageKey: "peynir" },
  { kod: "ispanak", ad: "Ispanaklı Börek", grupKod: "borek", imageKey: "ispanak" },
  { kod: "pogaca-p", ad: "Peynirli Poğaça", grupKod: "pogaca", imageKey: "pogaca" },
  { kod: "zeytin", ad: "Zeytinli Poğaça", grupKod: "pogaca", imageKey: "zeytin" },
  { kod: "patates", ad: "Patatesli Poğaça", grupKod: "pogaca", imageKey: "patates" },
  { kod: "kasar", ad: "Kaşarlı Poğaça", grupKod: "pogaca", imageKey: "kasar" },
  { kod: "sosis", ad: "Sosisli Poğaça", grupKod: "pogaca", imageKey: "sosis" },
];

function q(
  urunKod: string,
  boy: string | null,
  values: Partial<Record<string, number>>,
): SiparisSatir[] {
  return MOCK_CARILER.map((c) => ({
    urunKod,
    boy,
    cariKod: c.kod,
    miktar: values[c.kod] ?? 0,
  })).filter((row) => row.miktar > 0);
}

export const MOCK_QUANTITIES: SiparisSatir[] = [
  ...q("turta", "N0", { SIVAS: 2, YA: 1 }),
  ...q("turta", "N1", { SIVAS: 4, CARSI: 2, YA: 3, KB: 1 }),
  ...q("turta", "N2", { SIVAS: 5, CARSI: 3, YA: 2, KB: 2 }),
  ...q("inci", "N2", { SIVAS: 3, CARSI: 1, KB: 2 }),
  ...q("cilek", "N2", { SIVAS: 4, CARSI: 2, YA: 3, KB: 1 }),
  ...q("meyve", "N1", { SIVAS: 2, YA: 1 }),
  ...q("meyve", "N2", { SIVAS: 6, CARSI: 4, YA: 3, KB: 2 }),
  ...q("meyve", "N3", { SIVAS: 2, CARSI: 1, YA: 1 }),
  ...q("antep", "N1", { SIVAS: 1, CARSI: 1 }),
  ...q("antep", "N2", { SIVAS: 4, CARSI: 2, YA: 2, KB: 1 }),
  ...q("antep", "N3", { SIVAS: 2, YA: 1, KB: 1 }),
  ...q("mevsim", "N2", { SIVAS: 3, CARSI: 2, KB: 1 }),
  ...q("findik", "N1", { CARSI: 2, YA: 1 }),
  ...q("findik", "N2", { SIVAS: 3, CARSI: 1, YA: 2, KB: 2 }),
  ...q("cizgi", "N1", { SIVAS: 2, KB: 1 }),
  ...q("cizgi", "N2", { SIVAS: 4, CARSI: 3, YA: 2 }),
  ...q("frambuaz", "N1", { SIVAS: 1, YA: 1 }),
  ...q("frambuaz", "N2", { SIVAS: 3, CARSI: 2, YA: 1, KB: 1 }),
  ...q("0-meyve", null, { SIVAS: 6, CARSI: 4, YA: 2, KB: 2 }),
  ...q("0-ciko", null, { SIVAS: 8, CARSI: 5, YA: 3, KB: 2 }),
  ...q("1-meyve", null, { SIVAS: 4, CARSI: 2, YA: 2, KB: 1 }),
  ...q("1-ciko", null, { SIVAS: 5, CARSI: 3, YA: 1, KB: 2 }),
  ...q("2-meyve", null, { SIVAS: 3, CARSI: 1, KB: 1 }),
  ...q("2-ciko", null, { SIVAS: 4, CARSI: 2, YA: 1 }),
  ...q("3-meyve", null, { SIVAS: 2, YA: 1 }),
  ...q("3-ciko", null, { SIVAS: 1, CARSI: 1, KB: 1 }),
  ...q("kurabiye", null, { SIVAS: 24, CARSI: 16, YA: 10, KB: 8 }),
  ...q("ceviz", null, { SIVAS: 12, CARSI: 8, KB: 6 }),
  ...q("acibadem", null, { SIVAS: 18, CARSI: 10, YA: 8, KB: 4 }),
  ...q("tuzlu", null, { SIVAS: 10, YA: 6, KB: 4 }),
  ...q("browni", null, { SIVAS: 6, CARSI: 4, YA: 3, KB: 2 }),
  ...q("su", null, { SIVAS: 8, CARSI: 6, YA: 4, KB: 3 }),
  ...q("sigara", null, { SIVAS: 30, CARSI: 18, YA: 12, KB: 10 }),
  ...q("kol", null, { SIVAS: 6, CARSI: 4, YA: 2 }),
  ...q("peynir", null, { SIVAS: 10, CARSI: 6, YA: 5, KB: 3 }),
  ...q("ispanak", null, { SIVAS: 4, CARSI: 2, KB: 2 }),
  ...q("pogaca-p", null, { SIVAS: 20, CARSI: 14, YA: 10, KB: 8 }),
  ...q("zeytin", null, { SIVAS: 16, CARSI: 10, YA: 6, KB: 4 }),
  ...q("patates", null, { SIVAS: 12, CARSI: 8, KB: 4 }),
  ...q("kasar", null, { SIVAS: 10, CARSI: 6, YA: 4, KB: 2 }),
  ...q("sosis", null, { SIVAS: 8, CARSI: 5, YA: 3 }),
];

export function formatReportDate(date = new Date()): string {
  const days = [
    "PAZAR",
    "PAZARTESİ",
    "SALI",
    "ÇARŞAMBA",
    "PERŞEMBE",
    "CUMA",
    "CUMARTESİ",
  ];
  const d = date.getDate().toString().padStart(2, "0");
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  const y = date.getFullYear();
  return `${d}.${m}.${y} · ${days[date.getDay()]}`;
}

export function shortDateLabel(date = new Date()): string {
  const d = date.getDate().toString().padStart(2, "0");
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  const y = date.getFullYear();
  return `${d}.${m}.${y}`;
}
