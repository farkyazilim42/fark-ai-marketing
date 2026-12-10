import { PLACEHOLDER_QUERIES, normalizeSiparisQuery } from "./placeholders";
import { emptyReportPayload, normalizeCariSelection } from "./report";
import type { BagciAPI, PublicSettings } from "../types";

const STORAGE_KEY = "bagci-siparis-config-v1";
const UNCONFIGURED = "SQL bağlantısı yapılandırılmadı.";

function defaultSettings(): PublicSettings {
  return {
    connection: {
      host: "",
      port: 1433,
      database: "",
      user: "",
      encrypt: true,
      trustServerCertificate: true,
      hasPassword: false,
    },
    queries: { ...PLACEHOLDER_QUERIES },
    selectedCariKodlari: [],
    availableCariler: [],
    cariError: UNCONFIGURED,
    configPath: "localStorage (web önizleme)",
    crypto: { mode: "none-web-preview" },
  };
}

function readLocal(): PublicSettings & { password?: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...defaultSettings(), password: "" };
    const parsed = JSON.parse(raw) as PublicSettings & { password?: string };
    return {
      ...defaultSettings(),
      ...parsed,
      connection: {
        ...defaultSettings().connection,
        ...parsed.connection,
      },
      queries: {
        ...PLACEHOLDER_QUERIES,
        ...parsed.queries,
        siparisMiktarlari: normalizeSiparisQuery(
          parsed.queries?.siparisMiktarlari ||
            PLACEHOLDER_QUERIES.siparisMiktarlari,
        ),
      },
      selectedCariKodlari: normalizeCariSelection(parsed.selectedCariKodlari),
      availableCariler: [],
      cariError: UNCONFIGURED,
      password: parsed.password || "",
    };
  } catch {
    return { ...defaultSettings(), password: "" };
  }
}

function writeLocal(settings: PublicSettings, password: string) {
  const { availableCariler: _cariler, cariError: _error, ...stored } = settings;
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...stored, password }),
  );
}

const browserFallback: BagciAPI = {
  async getSettings() {
    const local = readLocal();
    const { password: _p, ...rest } = local as PublicSettings & {
      password?: string;
    };
    return {
      ...rest,
      connection: {
        ...rest.connection,
        hasPassword: Boolean(local.password),
      },
      availableCariler: [],
      cariError: UNCONFIGURED,
    };
  },
  async saveSettings(payload) {
    const prev = readLocal();
    const password =
      payload.connection.password && payload.connection.password.length > 0
        ? payload.connection.password
        : prev.password || "";
    const settings: PublicSettings = {
      connection: {
        host: payload.connection.host,
        port: payload.connection.port,
        database: payload.connection.database,
        user: payload.connection.user,
        encrypt: payload.connection.encrypt,
        trustServerCertificate: payload.connection.trustServerCertificate,
        hasPassword: Boolean(password),
      },
      queries: payload.queries,
      selectedCariKodlari: normalizeCariSelection(payload.selectedCariKodlari),
      availableCariler: [],
      cariError: UNCONFIGURED,
      configPath: "localStorage (web önizleme)",
      crypto: { mode: "none-web-preview" },
    };
    writeLocal(settings, password);
    return { ok: true, settings };
  },
  async testConnection(payload) {
    if (!payload.host || !payload.database || !payload.user) {
      return { ok: false, error: "Host, veritabanı ve kullanıcı zorunlu." };
    }
    return {
      ok: false,
      error: "SQL bağlantısı yapılandırılmadı.",
    };
  },
  async loadReport(range) {
    return emptyReportPayload(range, UNCONFIGURED);
  },
};

export function getAPI(): BagciAPI {
  return window.bagciAPI ?? browserFallback;
}
