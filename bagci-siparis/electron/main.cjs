const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const {
  readConfig,
  writeConfig,
  toPublicConfig,
  mergeSave,
} = require("./config.cjs");
const {
  MOCK_CARILER,
  MOCK_GROUPS,
  MOCK_PRODUCTS,
  MOCK_QUANTITIES,
  formatReportDate,
  shortDateLabel,
} = require("./mock-data.cjs");
const {
  hasUsableConnection,
  testSqlConnection,
  runQuery,
  mapAnaGruplar,
  mapUrunler,
  mapCariler,
  mapMiktarlar,
} = require("./sql.cjs");

/** @type {BrowserWindow | null} */
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: "Bağcı Sipariş Raporu",
    backgroundColor: "#f3eadf",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    mainWindow.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

async function loadAvailableCariler(cfg) {
  if (!hasUsableConnection(cfg.connection)) return MOCK_CARILER;
  try {
    const rows = await runQuery(cfg.connection, cfg.queries.cariler);
    const mapped = mapCariler(rows);
    return mapped.length > 0 ? mapped : MOCK_CARILER;
  } catch {
    return MOCK_CARILER;
  }
}

function normalizeDateInput(value, fallback) {
  const s = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return fallback;
}

function todayYmdSafe() {
  const n = new Date();
  const y = n.getFullYear();
  const m = String(n.getMonth() + 1).padStart(2, "0");
  const d = String(n.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function rangeLabel(baslangic, bitis) {
  const fmt = (ymd) => {
    const [y, m, d] = ymd.split("-");
    return `${d}.${m}.${y}`;
  };
  if (baslangic === bitis) return formatReportDate(new Date(`${baslangic}T12:00:00`));
  return `${fmt(baslangic)} – ${fmt(bitis)}`;
}

async function buildReport(cfg, range = {}) {
  const baslangic = normalizeDateInput(range.baslangic, todayYmdSafe());
  const bitis = normalizeDateInput(range.bitis, baslangic);

  let cariler = MOCK_CARILER.filter((c) =>
    cfg.selectedCariKodlari.includes(c.kod),
  );
  if (cariler.length === 0) cariler = MOCK_CARILER;

  const mock = {
    source: "mock",
    banner: null,
    dateLabel: rangeLabel(baslangic, bitis),
    shortDate: baslangic === bitis
      ? baslangic.split("-").reverse().join(".")
      : `${baslangic.split("-").reverse().join(".")} – ${bitis.split("-").reverse().join(".")}`,
    baslangic,
    bitis,
    groups: MOCK_GROUPS,
    products: MOCK_PRODUCTS,
    cariler,
    quantities: MOCK_QUANTITIES,
  };

  if (!hasUsableConnection(cfg.connection)) {
    return {
      ...mock,
      banner:
        "Mikro SQL bağlantısı henüz yapılandırılmadı. Örnek veri gösteriliyor.",
    };
  }

  const dateParams = {
    baslangic: new Date(`${baslangic}T00:00:00`),
    bitis: new Date(`${bitis}T00:00:00`),
  };

  try {
    const [grupRows, urunRows, cariRows, miktarRows] = await Promise.all([
      runQuery(cfg.connection, cfg.queries.anaGruplar),
      runQuery(cfg.connection, cfg.queries.urunler),
      runQuery(cfg.connection, cfg.queries.cariler),
      runQuery(cfg.connection, cfg.queries.siparisMiktarlari, dateParams),
    ]);

    const groups = mapAnaGruplar(grupRows);
    const products = mapUrunler(urunRows);
    const allCariler = mapCariler(cariRows);
    const selected =
      cfg.selectedCariKodlari.length > 0
        ? allCariler.filter((c) => cfg.selectedCariKodlari.includes(c.kod))
        : allCariler;

    if (groups.length === 0 || products.length === 0 || selected.length === 0) {
      return {
        ...mock,
        banner:
          "SQL sorguları sonuç döndürmedi. Örnek veriye düşüldü. Ayarlardan sorguları kontrol edin.",
      };
    }

    return {
      source: "sql",
      banner: null,
      dateLabel: rangeLabel(baslangic, bitis),
      shortDate: mock.shortDate,
      baslangic,
      bitis,
      groups,
      products,
      cariler: selected,
      quantities: mapMiktarlar(miktarRows),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "SQL hatası";
    return {
      ...mock,
      banner: `SQL bağlantısı/sorgusu başarısız (${message}). Örnek veri gösteriliyor.`,
    };
  }
}

ipcMain.handle("settings:get", async () => {
  const cfg = readConfig();
  const availableCariler = await loadAvailableCariler(cfg);
  return {
    ...toPublicConfig(cfg),
    availableCariler,
    configPath: require("./config.cjs").configPath(),
  };
});

ipcMain.handle("settings:save", async (_event, payload) => {
  const current = readConfig();
  const next = mergeSave(current, payload || {});
  writeConfig(next);
  const availableCariler = await loadAvailableCariler(next);
  return {
    ok: true,
    settings: {
      ...toPublicConfig(next),
      availableCariler,
      configPath: require("./config.cjs").configPath(),
    },
  };
});

ipcMain.handle("sql:test", async (_event, payload) => {
  const current = readConfig();
  const password =
    payload?.password && String(payload.password).length > 0
      ? payload.password
      : current.connection.password;
  return testSqlConnection({
    host: String(payload?.host ?? current.connection.host).trim(),
    port: Number(payload?.port ?? current.connection.port) || 1433,
    database: String(payload?.database ?? current.connection.database).trim(),
    user: String(payload?.user ?? current.connection.user).trim(),
    password,
    encrypt: Boolean(payload?.encrypt ?? current.connection.encrypt),
    trustServerCertificate: Boolean(
      payload?.trustServerCertificate ??
        current.connection.trustServerCertificate,
    ),
  });
});

ipcMain.handle("report:load", async (_event, range) => {
  const cfg = readConfig();
  return buildReport(cfg, range || {});
});

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
