import {
  MOCK_CARILER,
  MOCK_GROUPS,
  MOCK_PRODUCTS,
  MOCK_QUANTITIES,
  formatReportDate,
  shortDateLabel,
} from "./mock-data";
import { PLACEHOLDER_QUERIES } from "./placeholders";
import type { BagciAPI, PublicSettings, ReportPayload } from "../types";

const STORAGE_KEY = "bagci-siparis-config-v1";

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
    selectedCariKodlari: MOCK_CARILER.map((c) => c.kod),
    availableCariler: MOCK_CARILER,
    configPath: "localStorage (web önizleme)",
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
      queries: { ...PLACEHOLDER_QUERIES, ...parsed.queries },
      availableCariler: MOCK_CARILER,
      password: parsed.password || "",
    };
  } catch {
    return { ...defaultSettings(), password: "" };
  }
}

function writeLocal(settings: PublicSettings, password: string) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...settings, password }),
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
      availableCariler: MOCK_CARILER,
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
      selectedCariKodlari: payload.selectedCariKodlari,
      availableCariler: MOCK_CARILER,
      configPath: "localStorage (web önizleme)",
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
      error:
        "Web önizlemede SQL testi yok. Masaüstü (Electron) uygulamasında LAN üzerinden test edilir.",
    };
  },
  async loadReport(): Promise<ReportPayload> {
    const settings = await this.getSettings();
    let cariler = MOCK_CARILER.filter((c) =>
      settings.selectedCariKodlari.includes(c.kod),
    );
    if (cariler.length === 0) cariler = MOCK_CARILER;
    return {
      source: "mock",
      banner: settings.connection.host
        ? "Önizleme modu: örnek veri. Gerçek SQL için Electron masaüstü uygulamasını çalıştırın."
        : "Mikro SQL bağlantısı henüz yapılandırılmadı. Örnek veri gösteriliyor.",
      dateLabel: formatReportDate(),
      shortDate: shortDateLabel(),
      groups: MOCK_GROUPS,
      products: MOCK_PRODUCTS,
      cariler,
      quantities: MOCK_QUANTITIES,
    };
  },
};

export function getAPI(): BagciAPI {
  return window.bagciAPI ?? browserFallback;
}
