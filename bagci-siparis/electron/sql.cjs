const fs = require("fs");
const path = require("path");
const sql = require("mssql");

function hasUsableConnection(conn) {
  return Boolean(conn && conn.host && conn.database && conn.user);
}

async function withMssql(conn, fn) {
  const config = {
    server: conn.host,
    port: conn.port || 1433,
    database: conn.database,
    user: conn.user,
    password: conn.password || "",
    options: {
      encrypt: Boolean(conn.encrypt),
      trustServerCertificate: Boolean(conn.trustServerCertificate),
      enableArithAbort: true,
    },
    connectionTimeout: 8000,
    requestTimeout: 15000,
  };
  const pool = new sql.ConnectionPool(config);
  await pool.connect();
  try {
    return await fn(pool);
  } finally {
    await pool.close().catch(() => undefined);
  }
}

async function testSqlConnection(conn) {
  if (!hasUsableConnection(conn)) {
    return { ok: false, error: "Host, veritabanı ve kullanıcı zorunlu." };
  }
  try {
    await withMssql(conn, async (pool) => {
      await pool.request().query("SELECT 1 AS ok");
    });
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Bağlantı başarısız.",
    };
  }
}

async function runQuery(conn, queryText, params = {}) {
  const cleaned = String(queryText || "")
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .trim();
  if (!cleaned) return [];
  return withMssql(conn, async (pool) => {
    const request = pool.request();
    for (const [key, value] of Object.entries(params || {})) {
      bindParam(request, key, value);
    }
    const result = await request.query(cleaned);
    const sets = Array.isArray(result.recordsets) ? result.recordsets : [];
    const hit = sets.find((set) => Array.isArray(set) && set.length > 0);
    return hit || result.recordset || [];
  });
}

const DATE_PARAM = new Set(["baslangic", "bitis"]);

function bindParam(request, key, value) {
  if (DATE_PARAM.has(String(key).toLowerCase())) {
    let compact = "";
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      const y = value.getFullYear();
      const m = String(value.getMonth() + 1).padStart(2, "0");
      const d = String(value.getDate()).padStart(2, "0");
      compact = `${y}${m}${d}`;
    } else {
      compact = String(value ?? "").replace(/-/g, "").slice(0, 8);
    }
    request.input(key, sql.VarChar(8), compact);
    return;
  }
  request.input(key, value);
}

function pick(row, keys) {
  const map = new Map(
    Object.entries(row).map(([k, v]) => [k.toLowerCase(), v]),
  );
  for (const key of keys) {
    if (map.has(key.toLowerCase())) return map.get(key.toLowerCase());
  }
  return undefined;
}

function asString(value, fallback = "") {
  if (value == null) return fallback;
  return String(value).trim();
}

function asNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function asBool(value) {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const s = String(value ?? "").toLowerCase();
  return s === "1" || s === "true" || s === "yes";
}

function sniffMime(buf) {
  if (!buf || buf.length < 4) return null;
  // JPEG, including JFIF FFD8FFE0.
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "image/png";
  }
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return "image/gif";
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46
  ) {
    return "image/webp";
  }
  return null;
}

function bufferToDataUrl(value) {
  let buf = null;
  if (Buffer.isBuffer(value)) buf = value;
  else if (value instanceof Uint8Array) buf = Buffer.from(value);
  else if (Array.isArray(value)) buf = Buffer.from(value);
  else if (value && typeof value === "object" && value.type === "Buffer" && Array.isArray(value.data)) {
    buf = Buffer.from(value.data);
  }
  if (!buf || buf.length < 4) return null;
  const mime = sniffMime(buf);
  if (!mime) return null;
  return `data:${mime};base64,${buf.toString("base64")}`;
}

/** Hex JPEG/PNG from Mikro, including 0xFFD8FFE0… and spaced hex. */
function hexToImageBuffer(text) {
  let hex = String(text || "").trim();
  if (/^0x/i.test(hex)) hex = hex.slice(2);
  hex = hex.replace(/[^0-9a-fA-F]/g, "");
  if (hex.length < 8 || hex.length % 2 !== 0) return null;
  const head = hex.slice(0, 8).toUpperCase();
  const isImage =
    head.startsWith("FFD8FF") || head === "89504E47" || head.startsWith("47494638");
  if (!isImage) return null;
  return Buffer.from(hex, "hex");
}

function rawBytesToImageBuffer(text) {
  if (typeof text !== "string" || text.length < 4) return null;
  const b0 = text.charCodeAt(0);
  const b1 = text.charCodeAt(1);
  const b2 = text.charCodeAt(2);
  if (b0 === 0xff && b1 === 0xd8 && b2 === 0xff) return Buffer.from(text, "latin1");
  if (b0 === 0x89 && b1 === 0x50 && b2 === 0x4e) return Buffer.from(text, "latin1");
  return null;
}

function localPathToSrc(filePath) {
  try {
    const resolved = path.resolve(filePath);
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return null;
    const buf = fs.readFileSync(resolved);
    return bufferToDataUrl(buf);
  } catch {
    return null;
  }
}

function valueToImageSrc(raw) {
  if (raw == null || raw === "") return null;

  const fromBuf = bufferToDataUrl(raw);
  if (fromBuf) return fromBuf;

  const text = String(raw).trim();
  if (!text) return null;
  if (/^data:image\//i.test(text)) return text;
  if (/^https?:\/\//i.test(text)) return text;
  if (/^file:\/\//i.test(text)) {
    try {
      const p = decodeURIComponent(text.replace(/^file:\/\//i, ""));
      return localPathToSrc(p) || text;
    } catch {
      return text;
    }
  }
  const fromHex = bufferToDataUrl(hexToImageBuffer(text));
  if (fromHex) return fromHex;
  const fromRaw = bufferToDataUrl(rawBytesToImageBuffer(text));
  if (fromRaw) return fromRaw;
  // base64 without data: prefix — only if the bytes are actually an image
  if (/^[A-Za-z0-9+/=\r\n]+$/.test(text) && text.replace(/\s+/g, "").length > 64) {
    try {
      const buf = Buffer.from(text.replace(/\s+/g, ""), "base64");
      if (buf.length > 32) return bufferToDataUrl(buf);
    } catch {
      /* fall through */
    }
  }
  // Windows / UNC / local path
  if (/^[a-zA-Z]:[\\/]/.test(text) || text.startsWith("\\\\") || text.startsWith("/")) {
    return localPathToSrc(text) || null;
  }
  return null;
}

function looseKey(name) {
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/\\t$/i, "")
    .replace(/^#/, "")
    .replace(/[\s_]+/g, "");
}

function isImageColumn(name) {
  const raw = String(name).toLowerCase();
  if (raw.endsWith("\\i")) return true;
  const key = looseKey(name);
  return (
    key.includes("resim") ||
    key.includes("image") ||
    key === "foto" ||
    key === "photo" ||
    key === "data"
  );
}

/** Named image column first; otherwise JPEG/PNG bytes or FFD8FFE0 hex. */
function imageFromRow(row) {
  const preferred = [];
  const rest = [];
  for (const [name, value] of Object.entries(row || {})) {
    if (isImageColumn(name)) preferred.push(value);
    else rest.push(value);
  }
  for (const value of preferred) {
    const src = valueToImageSrc(value);
    if (src) return src;
  }
  for (const value of rest) {
    const src = valueToImageSrc(value);
    if (src && src.startsWith("data:image/")) return src;
  }
  return null;
}

function pickLoose(row, aliases) {
  const map = new Map();
  for (const [name, value] of Object.entries(row || {})) {
    const key = looseKey(name);
    if (!map.has(key)) map.set(key, value);
  }
  for (const alias of aliases) {
    const value = map.get(looseKey(alias));
    if (value != null && String(value).trim() !== "") return value;
  }
  return undefined;
}

/** Column names as Mikro returns them from sp_SiparisOperasyonlari (msg_S_*). */
const ORDER_FIELDS = {
  urunKod: [
    "msg_s_0078",
    "stok kodu",
    "sip_stok_kod",
    "urun_kod",
    "sth_stok_kod",
    "sto_kod",
    "kod",
  ],
  urunAd: ["msg_s_0870", "stok ismi", "stok adı", "stok adi", "sto_isim", "ad"],
  grupKod: [
    "msg_s_4559",
    "ana grup kodu",
    "ana grup kod",
    "sto_anagrup_kod",
    "grup_kod",
  ],
  grupAd: [
    "ana grup ismi",
    "ana grup adı",
    "ana grup adi",
    "san_isim",
    "agradi",
    "ana grup",
  ],
  cariKod: [
    "msg_s_0200",
    "cari kodu",
    "müşteri kodu",
    "musteri kodu",
    "sip_musteri_kod",
    "cari_kod",
    "sth_cari_kodu",
  ],
  cariAd: [
    "msg_s_0201",
    "cari ismi",
    "cari adı",
    "cari adi",
    "cari ünvanı",
    "cari unvani",
    "cari_unvan1",
    "unvan",
  ],
  miktar: [
    "kalan miktar",
    "bekleyen miktar",
    "kalan",
    "bekleyen",
    "sipariş miktarı",
    "siparis miktari",
    "sip_miktar",
    "miktar",
    "msg_s_0165",
    "sth_miktar",
    "qty",
  ],
  boy: ["boy", "sth_boy"],
  numara: ["numara_pasta"],
};

function orderLineFromRow(row) {
  const urunKod = asString(pickLoose(row, ORDER_FIELDS.urunKod));
  const cariKod = asString(pickLoose(row, ORDER_FIELDS.cariKod));
  const miktar = asNumber(pickLoose(row, ORDER_FIELDS.miktar));
  if (!urunKod || !cariKod || miktar <= 0) return null;
  const urunAd = asString(pickLoose(row, ORDER_FIELDS.urunAd)) || urunKod;
  let grupKod = asString(pickLoose(row, ORDER_FIELDS.grupKod));
  let grupAd = asString(pickLoose(row, ORDER_FIELDS.grupAd));
  if (!grupKod && grupAd) grupKod = grupAd;
  if (!grupAd) grupAd = grupKod;
  let boy = asString(pickLoose(row, ORDER_FIELDS.boy));
  if (!/^N[0-3]$/i.test(boy)) boy = "";
  return {
    urunKod,
    urunAd,
    grupKod,
    grupAd,
    cariKod,
    cariAd: asString(pickLoose(row, ORDER_FIELDS.cariAd)) || cariKod,
    miktar,
    boy: boy ? boy.toUpperCase() : null,
    imageSrc: imageFromRow(row),
    numaraPasta:
      asBool(pickLoose(row, ORDER_FIELDS.numara)) ||
      /(?:^|\s)no(?:\s|$)/i.test(urunAd),
  };
}

function linesFromOrderRows(rows) {
  const lines = [];
  for (const row of rows || []) {
    const line = orderLineFromRow(row);
    if (line) lines.push(line);
  }
  return lines;
}

function columnNames(rows) {
  const row = (rows || []).find((item) => item && typeof item === "object");
  return row ? Object.keys(row) : [];
}

function mapAnaGruplar(rows) {
  const out = [];
  for (const row of rows) {
    const ad = asString(pick(row, ["ad", "agradi", "name"]));
    const kod = asString(pick(row, ["kod", "agrkod", "id"]));
    if (!kod && !ad) continue;
    const name = ad || kod;
    const id = kod || ad;
    const yaspasta = asBool(pick(row, ["yaspasta", "yas_pasta"]));
    const lower = name.toLocaleLowerCase("tr");
    const renkSinifi = yaspasta
      ? "yas"
      : lower.includes("kuru")
        ? "kuru"
        : lower.includes("börek") || lower.includes("borek")
          ? "borek"
          : lower.includes("poğaça") || lower.includes("pogaca")
            ? "pogaca"
            : "diger";
    out.push({ kod: id, ad: name, renkSinifi, yaspasta });
  }
  return out;
}

function mapUrunler(rows) {
  const out = [];
  for (const row of rows) {
    const ad = asString(pick(row, ["ad", "sto_isim", "name"]));
    const kod = asString(pick(row, ["kod", "sto_kod", "id"]));
    if (!kod && !ad) continue;
    const id = kod || ad;
    const name = ad || kod;
    const imageKey = asString(
      pick(row, ["image_key", "imagekey", "sto_resim_url", "image_url"]),
      id,
    );
    out.push({
      kod: id,
      ad: name,
      grupKod: asString(pick(row, ["grup_kod", "grupkod", "sto_anagrup_kod"])),
      imageKey,
      imageSrc: imageFromRow(row),
      numaraPasta: asBool(pick(row, ["numara_pasta", "numarapasta"])),
    });
  }
  return out;
}

function mapCariler(rows) {
  const out = [];
  for (const row of rows) {
    const ad = asString(pick(row, ["ad", "cari_unvan1", "unvan", "name"]));
    const kod = asString(pick(row, ["kod", "cari_kod", "id"]));
    if (!kod && !ad) continue;
    out.push({ kod: kod || ad, ad: ad || kod });
  }
  return out;
}

function mapMiktarlar(rows) {
  return rows
    .map((row) => {
      const boyRaw = pick(row, ["boy", "sth_boy"]);
      const boy =
        boyRaw == null || String(boyRaw).trim() === ""
          ? null
          : asString(boyRaw);
      return {
        urunKod: asString(pick(row, ["urun_kod", "urunkod", "sth_stok_kod"])),
        boy,
        cariKod: asString(pick(row, ["cari_kod", "carikod", "sth_cari_kodu"])),
        miktar: asNumber(pick(row, ["miktar", "sth_miktar", "qty"])),
      };
    })
    .filter((r) => r.urunKod && r.cariKod && r.miktar !== 0);
}

module.exports = {
  hasUsableConnection,
  testSqlConnection,
  runQuery,
  mapAnaGruplar,
  mapUrunler,
  mapCariler,
  mapMiktarlar,
  linesFromOrderRows,
  columnNames,
  imageFromRow,
};
