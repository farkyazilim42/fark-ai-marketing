import type { SiparisSatir, Urun } from "../types";

const BOY_RE = /^(.*?)[\s\-_]*(N[0-3])\s*$/i;

export function parseBoyFromName(ad: string): { base: string; boy: string | null } {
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

/** Aynı ürün adı + farklı N0–N3 → tek grup (Yaşpasta boy satırları). */
export function groupYasPastaProducts(products: Urun[]): {
  groups: YasPastaGroup[];
  numara: Urun[];
} {
  const numara = products.filter((p) => p.numaraPasta);
  const normal = products.filter((p) => !p.numaraPasta);
  const byBase = new Map<string, YasPastaGroup>();

  for (const p of normal) {
    const parsed = parseBoyFromName(p.ad);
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
    const boy = parsed.boy || "N2";
    const list = g.boyKodlari.get(boy) ?? [];
    list.push(p.kod);
    g.boyKodlari.set(boy, list);
  }

  return { groups: [...byBase.values()], numara };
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
    // Match explicit boy, or null boy when this size is a separate stock code
    if (boy != null) {
      if (rowBoy != null && rowBoy !== boy) continue;
      if (rowBoy == null) {
        // quantity without boy: count only if this stock code is mapped to this boy
        // (caller passes codes for that boy only)
      }
    } else if (rowBoy != null) {
      continue;
    }
    map.set(row.cariKod, (map.get(row.cariKod) ?? 0) + row.miktar);
  }
  return map;
}
