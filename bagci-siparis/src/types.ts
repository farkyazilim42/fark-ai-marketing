export type Cari = { kod: string; ad: string };

export type AnaGrup = {
  kod: string;
  ad: string;
  renkSinifi: "yas" | "kuru" | "borek" | "pogaca" | "diger";
  yaspasta: boolean;
};

export type Urun = {
  kod: string;
  ad: string;
  grupKod: string;
  imageKey: string;
  /** Mikro görseli: data URL, http(s) URL veya yerel dosya yolu (file://) */
  imageSrc?: string | null;
  numaraPasta?: boolean;
};

export type SiparisSatir = {
  urunKod: string;
  boy: string | null;
  cariKod: string;
  miktar: number;
};

export type ReportDateRange = {
  baslangic: string; // YYYY-MM-DD
  bitis: string;
};

export type ReportPayload = {
  source: "sql" | "empty";
  banner: string | null;
  bannerLevel?: "error" | "info";
  dateLabel: string;
  shortDate?: string;
  baslangic?: string;
  bitis?: string;
  groups: AnaGrup[];
  products: Urun[];
  cariler: Cari[];
  quantities: SiparisSatir[];
};

export type PublicSettings = {
  connection: {
    host: string;
    port: number;
    database: string;
    user: string;
    encrypt: boolean;
    trustServerCertificate: boolean;
    hasPassword: boolean;
  };
  queries: {
    anaGruplar: string;
    urunler: string;
    cariler: string;
    siparisMiktarlari: string;
  };
  selectedCariKodlari: string[];
  availableCariler: Cari[];
  /** Cari sorgusu boşsa veya çalışmazsa kısa hata. Liste uydurulmaz. */
  cariError?: string | null;
  configPath?: string;
  crypto?: {
    mode: "safeStorage" | "local-key" | string;
    platform?: string;
    hostname?: string;
    keyFile?: string | null;
  };
};

export type BagciAPI = {
  getSettings: () => Promise<PublicSettings>;
  saveSettings: (payload: {
    connection: {
      host: string;
      port: number;
      database: string;
      user: string;
      password?: string;
      encrypt: boolean;
      trustServerCertificate: boolean;
    };
    queries: PublicSettings["queries"];
    selectedCariKodlari: string[];
  }) => Promise<{ ok: boolean; settings: PublicSettings }>;
  testConnection: (payload: {
    host: string;
    port: number;
    database: string;
    user: string;
    password?: string;
    encrypt: boolean;
    trustServerCertificate: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  loadReport: (range?: ReportDateRange) => Promise<ReportPayload>;
};

declare global {
  interface Window {
    bagciAPI?: BagciAPI;
  }
}
