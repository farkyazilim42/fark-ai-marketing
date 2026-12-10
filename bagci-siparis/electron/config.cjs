const fs = require("fs");
const path = require("path");
const { app } = require("electron");
const { PLACEHOLDER_QUERIES } = require("./placeholders.cjs");
const { MOCK_CARILER } = require("./mock-data.cjs");

function defaultConfig() {
  return {
    connection: {
      host: "",
      port: 1433,
      database: "",
      user: "",
      password: "",
      encrypt: true,
      trustServerCertificate: true,
    },
    queries: { ...PLACEHOLDER_QUERIES },
    selectedCariKodlari: MOCK_CARILER.map((c) => c.kod),
  };
}

function configPath() {
  return path.join(app.getPath("userData"), "bagci-siparis-config.json");
}

function readConfig() {
  const file = configPath();
  try {
    if (!fs.existsSync(file)) {
      const cfg = defaultConfig();
      fs.writeFileSync(file, JSON.stringify(cfg, null, 2), "utf8");
      return cfg;
    }
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    const base = defaultConfig();
    return {
      connection: { ...base.connection, ...(parsed.connection || {}) },
      queries: { ...base.queries, ...(parsed.queries || {}) },
      selectedCariKodlari:
        Array.isArray(parsed.selectedCariKodlari) &&
        parsed.selectedCariKodlari.length > 0
          ? parsed.selectedCariKodlari.map(String)
          : base.selectedCariKodlari,
    };
  } catch {
    return defaultConfig();
  }
}

function writeConfig(next) {
  const file = configPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(next, null, 2), "utf8");
  return next;
}

function toPublicConfig(cfg) {
  return {
    connection: {
      host: cfg.connection.host,
      port: cfg.connection.port,
      database: cfg.connection.database,
      user: cfg.connection.user,
      encrypt: cfg.connection.encrypt,
      trustServerCertificate: cfg.connection.trustServerCertificate,
      hasPassword: Boolean(cfg.connection.password),
    },
    queries: cfg.queries,
    selectedCariKodlari: cfg.selectedCariKodlari,
  };
}

function mergeSave(current, payload) {
  const password =
    payload.connection &&
    typeof payload.connection.password === "string" &&
    payload.connection.password.length > 0
      ? payload.connection.password
      : current.connection.password;

  return {
    connection: {
      host: String(payload.connection?.host ?? current.connection.host).trim(),
      port: Number(payload.connection?.port) || 1433,
      database: String(
        payload.connection?.database ?? current.connection.database,
      ).trim(),
      user: String(payload.connection?.user ?? current.connection.user).trim(),
      password,
      encrypt: Boolean(
        payload.connection?.encrypt ?? current.connection.encrypt,
      ),
      trustServerCertificate: Boolean(
        payload.connection?.trustServerCertificate ??
          current.connection.trustServerCertificate,
      ),
    },
    queries: {
      anaGruplar: String(
        payload.queries?.anaGruplar ?? current.queries.anaGruplar,
      ),
      urunler: String(payload.queries?.urunler ?? current.queries.urunler),
      cariler: String(payload.queries?.cariler ?? current.queries.cariler),
      siparisMiktarlari: String(
        payload.queries?.siparisMiktarlari ??
          current.queries.siparisMiktarlari,
      ),
    },
    selectedCariKodlari: Array.isArray(payload.selectedCariKodlari)
      ? payload.selectedCariKodlari.map(String)
      : current.selectedCariKodlari,
  };
}

module.exports = {
  defaultConfig,
  readConfig,
  writeConfig,
  toPublicConfig,
  mergeSave,
  configPath,
};
