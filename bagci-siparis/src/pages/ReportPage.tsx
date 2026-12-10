import { useEffect, useMemo, useState } from "react";
import { ReportSheet } from "../components/ReportSheet";
import { getAPI } from "../lib/api";
import { todayYmd } from "../lib/dates";
import { printActiveSheet } from "../lib/print";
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
    }
  }

  useEffect(() => {
    void refresh({ baslangic: todayYmd(), bitis: todayYmd() });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial load only
  }, []);

  const groupCounts = useMemo(() => {
    const map = new Map<string, number>();
    if (!data) return map;
    for (const p of data.products) {
      map.set(p.grupKod, (map.get(p.grupKod) ?? 0) + 1);
    }
    return map;
  }, [data]);

  const activeGroup = data?.groups.find((g) => g.kod === active) ?? null;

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
          {(data?.groups || []).map((g) => (
            <button
              key={g.kod}
              type="button"
              role="tab"
              aria-selected={active === g.kod}
              className={active === g.kod ? "is-active" : undefined}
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
          Ana gruplar, stoklar (görsel) ve sipariş miktarları Mikro SQL’den gelir.
          Yalnız açık siparişler. Sütunlar ayarlardaki carilerdir.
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
        {data?.banner ? <div className="banner">{data.banner}</div> : null}
        {error ? <div className="banner error">{error}</div> : null}
        {!data ? <p className="loading">Rapor yükleniyor…</p> : null}
        {data && activeGroup ? (
          <ReportSheet group={activeGroup} data={data} />
        ) : null}
      </main>
    </div>
  );
}
