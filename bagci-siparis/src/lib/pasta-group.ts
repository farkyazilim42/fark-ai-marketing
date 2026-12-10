import type { SiparisSatir, Urun } from "../types";

const BOY_RE = /^(.*?)[\s\-_]*(N[0-3])\s*$/i;

export function parseBoyFromName(ad: string): {
  base: string;
  boy: string | null;
} {
  const m = ad.trim().match(BOY_RE);
  if (m) return { base: m[1].trim() || ad.trim(), boy: m[2].toUpperCase() };
  return { base: ad.trim(), boy: null };
}

export type YasPastaGroup = {
  key: string;
  name: string;
  imageKey: string;
  imageSrc?: string | null;
  /** boy → stok kodları (aynı boyda birden fazla kod olabilir) */
  boyKodlari: Map<string, string[]>;
};

/**
 * Yaşpasta ayırımı (DB ürün adına göre):
 * - ad sonunda N0–N3 → boy satırlı grid
 * - numaraPasta → numara listesi (boy kolonsuz)
 * - tek ad (N0–N3 yok, numara değil) → ayrı düz tablo
 */
export function groupYasPastaProducts(products: Urun[]): {
  sizeGroups: YasPastaGroup[];
  plain: Urun[];
  numara: Urun[];
} {
  const numara = products.filter((p) => p.numaraPasta);
  const rest = products.filter((p) => !p.numaraPasta);
  const byBase = new Map<string, YasPastaGroup>();
  const plain: Urun[] = [];

  for (const p of rest) {
    const parsed = parseBoyFromName(p.ad);
    if (!parsed.boy) {
      plain.push(p);
      continue;
    }
    const base = parsed.base;
    const key = base.toLocaleLowerCase("tr");
    let g = byBase.get(key);
    if (!g) {
      g = {
        key,
        name: base,
        imageKey: p.imageKey,
        imageSrc: p.imageSrc,
        boyKodlari: new Map(),
      };
      byBase.set(key, g);
    }
    if (!g.imageSrc && p.imageSrc) g.imageSrc = p.imageSrc;
    const list = g.boyKodlari.get(parsed.boy) ?? [];
    list.push(p.kod);
    g.boyKodlari.set(parsed.boy, list);
  }

  return { sizeGroups: [...byBase.values()], plain, numara };
}

export function qtyForCodes(
  quantities: SiparisSatir[],
  urunKodlari: string[],
  boy: string | null,
): Map<string, number> {
  const set = new Set(urunKodlari);
  const map = new Map<string, number>();
  for (const row of quantities) {
    if (!set.has(row.urunKod)) continue;
    const rowBoy = row.boy ? String(row.boy).toUpperCase() : null;
    if (boy != null) {
      if (rowBoy != null && rowBoy !== boy) continue;
    } else if (rowBoy != null) {
      continue;
    }
    map.set(row.cariKod, (map.get(row.cariKod) ?? 0) + row.miktar);
  }
  return map;
}
