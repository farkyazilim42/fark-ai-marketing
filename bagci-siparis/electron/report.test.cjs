const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  assembleReport,
  emptyReport,
  normalizeCariSelection,
  shortSqlError,
  toProcDate,
} = require("./report.cjs");
const {
  PLACEHOLDER_QUERIES,
  normalizeSiparisQuery,
} = require("./placeholders.cjs");

const SAMPLE_NAMES = [
  "SİVAS CADDESİ",
  "YA ŞUBE",
  "KB ŞUBE",
  "Un Kurabiyesi",
  "Siyah Soslu Turta",
  "ÖRNEK",
];

function assertNoSample(report) {
  const text = JSON.stringify(report);
  for (const name of SAMPLE_NAMES) {
    assert.equal(text.includes(name), false, name);
  }
}

test("missing SQL is an empty form and a short error", () => {
  const report = emptyReport(
    "2026-12-10",
    "2026-12-10",
    "SQL bağlantısı yapılandırılmadı.",
  );
  assert.equal(report.source, "empty");
  assert.equal(report.products.length, 0);
  assert.equal(report.groups.length, 0);
  assert.equal(report.cariler.length, 0);
  assert.equal(report.quantities.length, 0);
  assert.equal(report.bannerLevel, "error");
  assertNoSample(report);
});

test("proc dates are yyyymmdd", () => {
  assert.equal(toProcDate("2026-11-01"), "20261101");
  assert.equal(toProcDate("20261210"), "20261210");
  assert.equal(toProcDate(""), "");
});

test("placeholder is the working procedure call with date parameters", () => {
  const sql = PLACEHOLDER_QUERIES.siparisMiktarlari;
  assert.match(sql, /EXEC dbo\.sp_SiparisOperasyonlari/i);
  assert.match(sql, /@baslangic/);
  assert.match(sql, /@bitis/);
  assert.match(sql, /N'0'/);
  assert.doesNotMatch(sql, /STOK_HAREKETLERI/);
  assert.doesNotMatch(sql, /20261101/);

  const legacy =
    "SELECT sth_stok_kod AS urun_kod FROM STOK_HAREKETLERI WHERE sth_kapat_fl = 0";
  assert.equal(normalizeSiparisQuery(legacy), sql);

  const called =
    "exec dbo.sp_SiparisOperasyonlari 0,'20261101','20261210',0,0,1,0,0,1,N'',1,N'',0,1,0,1,0,N'0',0";
  const migrated = normalizeSiparisQuery(called);
  assert.match(migrated, /@baslangic\s*,\s*@bitis/);
  assert.doesNotMatch(migrated, /20261101/);
  assert.match(migrated, /N'0'/);
});

test("procedure rows supply product, jpeg, qty, cari name, and ana grup", () => {
  const jpeg = Buffer.from(
    "ffd8ffe000104a46494600010100000100010000ffd9",
    "hex",
  );
  const report = assembleReport({
    orderRows: [
      {
        msg_S_0078: "ST1",
        msg_S_0870: "Fıstıklı Turta N1",
        msg_S_4559: "01",
        "Ana Grup": "Yaşpasta",
        msg_S_0200: "MRK",
        msg_S_0201: "Merkez Şube",
        "msg_S_0165\\T": 4,
        boy: "N1",
        "RESIM\\I": jpeg.toString("hex"),
      },
      {
        msg_S_0078: "ST2",
        msg_S_0870: "Fıstıklı Turta N2",
        msg_S_4559: "01",
        "Ana Grup": "Yaşpasta",
        msg_S_0200: "SHL",
        msg_S_0201: "Sahil Şube",
        msg_S_0165: 2,
        boy: "N2",
      },
      {
        msg_S_0078: "ST3",
        msg_S_0870: "Sade Profiterol",
        msg_S_4559: "01",
        "Ana Grup": "Yaşpasta",
        msg_S_0200: "MRK",
        msg_S_0201: "Merkez Şube",
        msg_S_0165: 1,
      },
      {
        msg_S_0078: "BK1",
        msg_S_0870: "Su Böreği",
        msg_S_4559: "02",
        "Ana Grup": "Börek",
        msg_S_0200: "MRK",
        msg_S_0201: "Merkez Şube",
        msg_S_0165: 6,
      },
      {
        msg_S_0078: "KR1",
        msg_S_0870: "Un Kurabiyesi",
        msg_S_4559: "03",
        "Ana Grup": "Kuru Pasta",
        msg_S_0200: "YA",
        msg_S_0201: "YA ŞUBE",
        msg_S_0165: 0,
      },
    ],
    grupRows: [
      { kod: "03", ad: "Kuru Pasta", yaspasta: 0 },
      { kod: "99", ad: "Poğaça", yaspasta: 0 },
    ],
    cariRows: [
      { kod: "YA", ad: "YA ŞUBE" },
      { kod: "KB", ad: "KB ŞUBE" },
      { kod: "SIVAS", ad: "SİVAS CADDESİ ŞUBE" },
    ],
    baslangic: "2026-11-01",
    bitis: "2026-12-10",
  });

  assert.equal(report.source, "sql");
  assert.equal(report.banner, null);
  assert.deepEqual(
    report.groups.map((group) => group.ad),
    ["Yaşpasta", "Börek"],
  );
  assert.equal(report.groups[0].yaspasta, true);
  assert.equal(report.groups[1].yaspasta, false);
  assert.deepEqual(
    report.products.map((product) => product.ad),
    ["Fıstıklı Turta N1", "Fıstıklı Turta N2", "Sade Profiterol", "Su Böreği"],
  );
  assert.equal(report.products[0].imageSrc.startsWith("data:image/jpeg"), true);
  const raw = Buffer.from(
    report.products[0].imageSrc.replace(/^data:image\/jpeg;base64,/, ""),
    "base64",
  );
  assert.equal(raw.subarray(0, 4).toString("hex"), "ffd8ffe0");
  assert.equal(report.products[2].imageSrc, null);
  assert.deepEqual(
    report.cariler.map((cari) => cari.ad),
    ["Merkez Şube", "Sahil Şube"],
  );
  assert.deepEqual(
    report.quantities.map((row) => [row.urunKod, row.boy, row.cariKod, row.miktar]),
    [
      ["ST1", "N1", "MRK", 4],
      ["ST2", "N2", "SHL", 2],
      ["ST3", null, "MRK", 1],
      ["BK1", null, "MRK", 6],
    ],
  );
  assertNoSample(report);
});

test("no order rows means an empty form, not a sample table", () => {
  const report = assembleReport({
    orderRows: [],
    grupRows: [{ kod: "01", ad: "Yaşpasta", yaspasta: 1 }],
    urunRows: [{ kod: "ST1", ad: "Fıstıklı Turta N1", grup_kod: "01" }],
    cariRows: [{ kod: "YA", ad: "YA ŞUBE" }],
    baslangic: "2026-12-10",
    bitis: "2026-12-10",
  });
  assert.equal(report.groups.length, 0);
  assert.equal(report.products.length, 0);
  assert.equal(report.cariler.length, 0);
  assert.equal(report.quantities.length, 0);
  assert.equal(report.bannerLevel, "info");
  assert.match(report.banner, /açık sipariş yok/);
  assertNoSample(report);
});

test("rows that are not ürün or cari stay empty and name the columns", () => {
  const report = assembleReport({
    orderRows: [{ foo: 1, bar: "x" }],
    baslangic: "2026-12-01",
    bitis: "2026-12-01",
  });
  assert.equal(report.source, "empty");
  assert.equal(report.products.length, 0);
  assert.equal(report.bannerLevel, "error");
  assert.match(report.banner, /okunamadı/);
  assert.match(report.banner, /foo/);
});

test("legacy sample cari codes are not a saved selection", () => {
  assert.deepEqual(normalizeCariSelection(["SIVAS", "CARSI", "YA", "KB"]), []);
  assert.deepEqual(normalizeCariSelection(["MRK"]), ["MRK"]);
});

test("sql errors stay short", () => {
  assert.equal(shortSqlError(new Error("x".repeat(400))).length, 158);
  assert.match(shortSqlError(new Error("Login failed.")), /Login failed/);
});
