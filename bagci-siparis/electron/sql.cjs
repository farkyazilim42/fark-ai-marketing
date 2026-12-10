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
      request.input(key, value);
    }
    const result = await request.query(cleaned);
    return result.recordset || [];
  });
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
  if (!buf || buf.length < 4) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50) return "image/png";
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf[0] === 0x47 && buf[1] === 0x49) return "image/gif";
  if (buf[0] === 0x52 && buf[1] === 0x49) return "image/webp";
  return "image/jpeg";
}

function bufferToDataUrl(value) {
  let buf = null;
  if (Buffer.isBuffer(value)) buf = value;
  else if (value instanceof Uint8Array) buf = Buffer.from(value);
  else if (Array.isArray(value)) buf = Buffer.from(value);
  else if (value && typeof value === "object" && value.type === "Buffer" && Array.isArray(value.data)) {
    buf = Buffer.from(value.data);
  }
  if (!buf || buf.length === 0) return null;
  const mime = sniffMime(buf);
  return `data:${mime};base64,${buf.toString("base64")}`;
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

/**
 * Mikro ürün görseli: binary/base64, http(s)/data URL veya LAN dosya yolu.
 * Beklenen kolon adları (herhangi biri): image, image_src, image_url, image_path,
 * resim, resim_url, sto_resim, sto_resim_url, GuidResim, binary blob.
 */
function resolveImageSrc(row) {
  const raw = pick(row, [
    "image",
    "image_src",
    "imagesrc",
    "image_url",
    "imageurl",
    "image_path",
    "imagepath",
    "resim",
    "resim_url",
    "resimurl",
    "sto_resim",
    "sto_resim_url",
    "guidresim",
    "foto",
    "photo",
  ]);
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
  // base64 without data: prefix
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

function mapAnaGruplar(rows) {
  return rows.map((row, index) => {
    const ad = asString(pick(row, ["ad", "agradi", "name"]), `Grup ${index + 1}`);
    const kod = asString(pick(row, ["kod", "agrkod", "id"]), ad);
    const yaspasta = asBool(pick(row, ["yaspasta", "yas_pasta"]));
    const lower = ad.toLocaleLowerCase("tr");
    const renkSinifi = yaspasta
      ? "yas"
      : lower.includes("kuru")
        ? "kuru"
        : lower.includes("börek") || lower.includes("borek")
          ? "borek"
          : lower.includes("poğaça") || lower.includes("pogaca")
            ? "pogaca"
            : "diger";
    return { kod, ad, renkSinifi, yaspasta };
  });
}

function mapUrunler(rows) {
  return rows.map((row, index) => {
    const ad = asString(pick(row, ["ad", "sto_isim", "name"]), `Ürün ${index + 1}`);
    const kod = asString(pick(row, ["kod", "sto_kod", "id"]), ad);
    const imageKey = asString(
      pick(row, ["image_key", "imagekey", "sto_resim_url", "image_url"]),
      kod,
    );
    return {
      kod,
      ad,
      grupKod: asString(pick(row, ["grup_kod", "grupkod", "sto_anagrup_kod"])),
      imageKey,
      imageSrc: resolveImageSrc(row),
      numaraPasta: asBool(pick(row, ["numara_pasta", "numarapasta"])),
    };
  });
}

function mapCariler(rows) {
  return rows.map((row, index) => {
    const ad = asString(pick(row, ["ad", "cari_unvan1", "unvan", "name"]), `Cari ${index + 1}`);
    const kod = asString(pick(row, ["kod", "cari_kod", "id"]), ad);
    return { kod, ad };
  });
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
};
