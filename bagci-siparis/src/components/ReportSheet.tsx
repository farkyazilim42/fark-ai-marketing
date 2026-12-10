import type { ReactNode } from "react";
import { ProductThumb } from "./ProductThumb";
import type { AnaGrup, Cari, ReportPayload, Urun } from "../types";
import { groupYasPastaProducts, qtyForCodes } from "../lib/pasta-group";

function qtyMap(
  quantities: ReportPayload["quantities"],
  urunKod: string,
  boy: string | null,
) {
  const map = new Map<string, number>();
  for (const row of quantities) {
    if (row.urunKod !== urunKod) continue;
    const rowBoy = row.boy ?? null;
    if ((boy ?? null) !== rowBoy) continue;
    map.set(row.cariKod, (map.get(row.cariKod) ?? 0) + row.miktar);
  }
  return map;
}

function QtyCells({
  cariler,
  map,
}: {
  cariler: Cari[];
  map: Map<string, number>;
}) {
  let total = 0;
  const cells = cariler.map((c) => {
    const v = map.get(c.kod) ?? 0;
    total += v;
    return (
      <td key={c.kod} className="qty">
        {v > 0 ? v : ""}
      </td>
    );
  });
  return (
    <>
      {cells}
      <td className="tot">{total > 0 ? total : ""}</td>
    </>
  );
}

function CariHeaders({ cariler }: { cariler: Cari[] }) {
  return (
    <>
      {cariler.map((c) => {
        const parts = c.ad.split(/\s+/);
        return (
          <th key={c.kod} className="cari" scope="col" title={c.ad}>
            {parts.map((p, i) => (
              <span key={i}>
                {p}
                {i < parts.length - 1 ? <br /> : null}
              </span>
            ))}
          </th>
        );
      })}
      <th className="tot" scope="col">
        TOPLAM
      </th>
    </>
  );
}

function YasPastaTable({
  products,
  cariler,
  quantities,
}: {
  products: Urun[];
  cariler: Cari[];
  quantities: ReportPayload["quantities"];
}) {
  const { groups, numara } = groupYasPastaProducts(products);
  const colSpan = 3 + cariler.length + 1;

  let band = false;
  const rows: ReactNode[] = [];

  for (const product of groups) {
    const sizeOrder = ["N0", "N1", "N2", "N3"].filter((boy) =>
      product.boyKodlari.has(boy),
    );
    // Also include sizes that appear only in quantity rows for these codes
    const allCodes = [...product.boyKodlari.values()].flat();
    for (const boy of ["N0", "N1", "N2", "N3"]) {
      if (sizeOrder.includes(boy)) continue;
      const m = qtyForCodes(quantities, allCodes, boy);
      if ([...m.values()].some((v) => v > 0)) sizeOrder.push(boy);
    }
    const useSizes =
      sizeOrder.length > 0
        ? ["N0", "N1", "N2", "N3"].filter((b) => sizeOrder.includes(b))
        : ["N2"];
    const isBand = band;
    band = !band;
    useSizes.forEach((boy, idx) => {
      const codes = product.boyKodlari.get(boy) ?? allCodes;
      const map = qtyForCodes(quantities, codes, boy);
      rows.push(
        <tr
          key={`${product.key}-${boy}`}
          className={`${idx === 0 ? "prod-start" : ""} ${isBand ? "band" : ""}`.trim()}
        >
          {idx === 0 ? (
            <>
              <td className="img" rowSpan={useSizes.length}>
                <ProductThumb
                  imageKey={product.imageKey}
                  imageSrc={product.imageSrc}
                  name={product.name}
                />
              </td>
              <td className="name" rowSpan={useSizes.length}>
                {product.name}
              </td>
            </>
          ) : null}
          <td className="boy">{boy}</td>
          <QtyCells cariler={cariler} map={map} />
        </tr>,
      );
    });
  }

  if (numara.length > 0) {
    rows.push(
      <tr key="subhead" className="subhead">
        <td colSpan={colSpan}>NUMARA PASTALAR</td>
      </tr>,
    );
    numara.forEach((product, i) => {
      const map = qtyMap(quantities, product.kod, null);
      rows.push(
        <tr key={product.kod} className={i % 2 ? "band" : undefined}>
          <td className="img">
            <ProductThumb imageKey={product.imageKey} imageSrc={product.imageSrc} name={product.ad} />
          </td>
          <td className="name" colSpan={2}>
            {product.ad}
          </td>
          <QtyCells cariler={cariler} map={map} />
        </tr>,
      );
    });
  }

  return (
    <table className="grid yas">
      <thead>
        <tr>
          <th className="hi" scope="col">
            Resim
          </th>
          <th className="hn" scope="col">
            Ürün adı
          </th>
          <th scope="col">Boy</th>
          <CariHeaders cariler={cariler} />
        </tr>
      </thead>
      <tbody>{rows}</tbody>
    </table>
  );
}

function PlainTable({
  products,
  cariler,
  quantities,
}: {
  products: Urun[];
  cariler: Cari[];
  quantities: ReportPayload["quantities"];
}) {
  return (
    <table className="grid plain">
      <thead>
        <tr>
          <th className="hi" scope="col">
            Resim
          </th>
          <th className="hn" scope="col">
            Ürün adı
          </th>
          <CariHeaders cariler={cariler} />
        </tr>
      </thead>
      <tbody>
        {products.map((product, i) => {
          const map = qtyMap(quantities, product.kod, null);
          // also sum any boy rows if present
          for (const row of quantities) {
            if (row.urunKod === product.kod && row.boy) {
              map.set(row.cariKod, (map.get(row.cariKod) ?? 0) + row.miktar);
            }
          }
          return (
            <tr
              key={product.kod}
              className={`prod-start ${i % 2 ? "band" : ""}`.trim()}
            >
              <td className="img">
                <ProductThumb imageKey={product.imageKey} imageSrc={product.imageSrc} name={product.ad} />
              </td>
              <td className="name">{product.ad}</td>
              <QtyCells cariler={cariler} map={map} />
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function ReportSheet({
  group,
  data,
}: {
  group: AnaGrup;
  data: ReportPayload;
}) {
  const products = data.products.filter((p) => p.grupKod === group.kod);
  const lede = group.yaspasta
    ? "Turta ve pastalar boy satırlı. Numara pastalar aynı şube sütunlarında, ayrı boy satırı olmadan."
    : "Her ürün tek satır. N0–N3 boyu yok. Miktar seçilen sipariş carilerine dağıtılır.";

  return (
    <article
      className={`sheet print-sheet ${group.yaspasta ? "sheet-yas" : "sheet-plain"}`}
      data-print-orient={group.yaspasta ? "landscape" : "portrait"}
    >
      <header className="sheet-head">
        <div>
          <div className="kicker">{data.dateLabel}</div>
          <h1>
            <i className={`pip d-${group.renkSinifi}`} />
            {group.ad}
          </h1>
          <p className="lede">{lede}</p>
        </div>
        <span className="badge no-print">
          <i />
          {data.source === "mock" ? "ÖRNEK VERİ" : "CANLI SQL"}
        </span>
      </header>
      {group.yaspasta ? (
        <YasPastaTable
          products={products}
          cariler={data.cariler}
          quantities={data.quantities}
        />
      ) : (
        <PlainTable
          products={products}
          cariler={data.cariler}
          quantities={data.quantities}
        />
      )}
      <p className="sheet-foot">
        Boş hücre sipariş yok. Toplam, satırdaki cari miktarlarının toplamıdır.
      </p>
    </article>
  );
}
