const fs = require("fs");
const path = require("path");
const { app } = require("electron");
const {
  PLACEHOLDER_QUERIES,
  normalizeSiparisQuery,
} = require("./placeholders.cjs");
const { normalizeCariSelection } = require("./report.cjs");
const {
  encryptSecret,
  decryptSecret,
  describeCrypto,
} = require("./secrets.cjs");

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
    selectedCariKodlari: [],
  };
}

function configPath() {
  return path.join(app.getPath("userData"), "bagci-siparis-config.json");
}

/**
 * Persist to disk: sensitive fields encrypted; no plaintext password/user.
 */
function serializeForDisk(cfg) {
  const userPlain = cfg.connection.user || "";
  const passPlain = cfg.connection.password || "";
  const connection = {
    host: cfg.connection.host,
    port: cfg.connection.port,
    database: cfg.connection.database,
    encrypt: cfg.connection.encrypt,
    trustServerCertificate: cfg.connection.trustServerCertificate,
  };
  if (userPlain) {
    connection.userEnc = encryptSecret(userPlain);
  } else {
    connection.user = "";
  }
  if (passPlain) {
    connection.passwordEnc = encryptSecret(passPlain);
  }
  return {
    connection,
    queries: cfg.queries,
    selectedCariKodlari: cfg.selectedCariKodlari,
    crypto: describeCrypto(),
  };
}

/**
 * Load from disk: decrypt secrets into in-memory plaintext for SQL use only.
 */
function deserializeFromDisk(parsed) {
  const base = defaultConfig();
  const raw = { ...base.connection, ...(parsed.connection || {}) };

  let user = "";
  if (raw.userEnc) {
    user = decryptSecret(raw.userEnc);
  } else if (typeof raw.user === "string") {
    user = raw.user;
  }

  let password = "";
  if (raw.passwordEnc) {
    password = decryptSecret(raw.passwordEnc);
  } else if (typeof raw.password === "string") {
    password = raw.password;
  }

  return {
    connection: {
      host: String(raw.host || ""),
      port: Number(raw.port) || 1433,
      database: String(raw.database || ""),
      user,
      password,
      encrypt: Boolean(raw.encrypt),
      trustServerCertificate: Boolean(raw.trustServerCertificate),
    },
    queries: {
      ...base.queries,
      ...(parsed.queries || {}),
      siparisMiktarlari: normalizeSiparisQuery(
        (parsed.queries && parsed.queries.siparisMiktarlari) ||
          base.queries.siparisMiktarlari,
      ),
    },
    selectedCariKodlari: normalizeCariSelection(parsed.selectedCariKodlari),
  };
}

function readConfig() {
  const file = configPath();
  try {
    if (!fs.existsSync(file)) {
      const cfg = defaultConfig();
      writeConfig(cfg);
      return cfg;
    }
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    const cfg = deserializeFromDisk(parsed);
    // Migrate legacy plaintext on first successful read
    const needsMigrate =
      parsed.connection &&
      (typeof parsed.connection.password === "string" ||
        (typeof parsed.connection.user === "string" &&
          parsed.connection.user.length > 0 &&
          !parsed.connection.userEnc));
    if (needsMigrate && (cfg.connection.password || cfg.connection.user)) {
      writeConfig(cfg);
    }
    return cfg;
  } catch {
    return defaultConfig();
  }
}

function writeConfig(next) {
  const file = configPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const disk = serializeForDisk(next);
  fs.writeFileSync(file, JSON.stringify(disk, null, 2), "utf8");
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
    configPath: configPath(),
    crypto: describeCrypto(),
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
    selectedCariKodlari: normalizeCariSelection(
      Array.isArray(payload.selectedCariKodlari)
        ? payload.selectedCariKodlari
        : current.selectedCariKodlari,
    ),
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
