import { useEffect, useMemo, useState } from "react";
import { EmptyReportSheet, ReportSheet } from "../components/ReportSheet";
import { getAPI } from "../lib/api";
import { todayYmd } from "../lib/dates";
import { printActiveSheet } from "../lib/print";
import { emptyReportPayload } from "../lib/report";
import type { ReportPayload } from "../types";

type Props = {
  onOpenAdmin: () => void;
};

export function ReportPage({ onOpenAdmin }: Props) {
  const [data, setData] = useState<ReportPayload | null>(null);
  const [active, setActive] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [baslangic, setBaslangic] = useState(todayYmd);
  const [bitis, setBitis] = useState(todayYmd);

  async function refresh(range = { baslangic, bitis }) {
    setError(null);
    try {
      const payload = await getAPI().loadReport(range);
      setData(payload);
      if (payload.baslangic) setBaslangic(payload.baslangic);
      if (payload.bitis) setBitis(payload.bitis);
      setActive((prev) =>
        payload.groups.some((g) => g.kod === prev)
          ? prev
          : payload.groups[0]?.kod || "",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rapor yüklenemedi.");
      setData(emptyReportPayload(range, null));
      setActive("");
    }
  }

  useEffect(() => {
    void refresh({ baslangic: todayYmd(), bitis: todayYmd() });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial load only
  }, []);

  const orderedCodes = useMemo(() => {
    const set = new Set<string>();
    for (const row of data?.quantities || []) {
      if (row.miktar > 0) set.add(row.urunKod);
    }
    return set;
  }, [data]);

  const visibleGroups = useMemo(() => {
    if (!data) return [];
    return data.groups.filter((group) =>
      data.products.some(
        (product) =>
          product.grupKod === group.kod && orderedCodes.has(product.kod),
      ),
    );
  }, [data, orderedCodes]);

  const groupCounts = useMemo(() => {
    const map = new Map<string, number>();
    if (!data) return map;
    for (const product of data.products) {
      if (!orderedCodes.has(product.kod)) continue;
      map.set(product.grupKod, (map.get(product.grupKod) ?? 0) + 1);
    }
    return map;
  }, [data, orderedCodes]);

  const activeGroup =
    visibleGroups.find((group) => group.kod === active) ??
    visibleGroups[0] ??
    null;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand-block">
          <img src="./bagci-logo.png" alt="Bağcı" className="logo" />
          <div className="doc-name">Sipariş raporu</div>
          <div className="doc-date">{data?.shortDate || "—"}</div>
        </div>
        <div className="nav-label">ANA GRUPLAR</div>
        <div className="menu" role="tablist" aria-label="Ana gruplar">
          {visibleGroups.map((g) => (
            <button
              key={g.kod}
              type="button"
              role="tab"
              aria-selected={activeGroup?.kod === g.kod}
              className={activeGroup?.kod === g.kod ? "is-active" : undefined}
              onClick={() => setActive(g.kod)}
            >
              <span className="gname">
                <i className={`dot d-${g.renkSinifi}`} />
                {g.ad}
              </span>
              <span className="count">{groupCounts.get(g.kod) ?? 0}</span>
            </button>
          ))}
        </div>
        <p className="side-note">
          Menüde yalnız bu aralıkta açık siparişi olan ana gruplar vardır.
          Sütunlar sipariş sorgusundaki cari adlarıdır. Görseller Mikro JPEG.
        </p>
        <div className="side-actions no-print">
          <button
            type="button"
            className="btn side"
            onClick={() => void refresh()}
          >
            Yenile
          </button>
          <button
            type="button"
            className="btn side"
            disabled={!activeGroup}
            onClick={() =>
              printActiveSheet({ landscape: Boolean(activeGroup?.yaspasta) })
            }
          >
            Yazdır
          </button>
          <button type="button" className="btn side" onClick={onOpenAdmin}>
            Ayarlar
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="date-bar">
          <label>
            Başlangıç
            <input
              type="date"
              value={baslangic}
              onChange={(e) => setBaslangic(e.target.value)}
            />
          </label>
          <label>
            Bitiş
            <input
              type="date"
              value={bitis}
              onChange={(e) => setBitis(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn primary"
            onClick={() => void refresh({ baslangic, bitis })}
          >
            Uygula
          </button>
          <button
            type="button"
            className="btn secondary no-print"
            disabled={!activeGroup}
            onClick={() =>
              printActiveSheet({ landscape: Boolean(activeGroup?.yaspasta) })
            }
          >
            Yazdır
          </button>
        </div>
        {data?.banner ? (
          <div
            className={
              data.bannerLevel === "info" ? "banner" : "banner error"
            }
          >
            {data.banner}
          </div>
        ) : null}
        {error ? <div className="banner error">{error}</div> : null}
        {!data ? <p className="loading">Rapor yükleniyor…</p> : null}
        {data && activeGroup ? (
          <ReportSheet group={activeGroup} data={data} />
        ) : null}
        {data && !activeGroup ? <EmptyReportSheet data={data} /> : null}
      </main>
    </div>
  );
}
