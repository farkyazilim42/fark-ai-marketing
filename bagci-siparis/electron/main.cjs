const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const {
  readConfig,
  writeConfig,
  toPublicConfig,
  mergeSave,
} = require("./config.cjs");
const {
  hasUsableConnection,
  testSqlConnection,
  runQuery,
  mapCariler,
} = require("./sql.cjs");
const {
  assembleReport,
  emptyReport,
  resolveRange,
  shortSqlError,
  toProcDate,
} = require("./report.cjs");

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
  if (!hasUsableConnection(cfg.connection)) {
    return { cariler: [], error: "SQL bağlantısı yapılandırılmadı." };
  }
  try {
    const rows = await runQuery(cfg.connection, cfg.queries.cariler);
    const cariler = mapCariler(rows);
    return {
      cariler,
      error: cariler.length === 0 ? "Cari sorgusu sütun döndürmedi." : null,
    };
  } catch (error) {
    return { cariler: [], error: `Cari sorgusu çalışmadı. ${shortSqlError(error)}` };
  }
}

async function buildReport(cfg, range = {}) {
  const { baslangic, bitis } = resolveRange(range);
  if (!hasUsableConnection(cfg.connection)) {
    return emptyReport(baslangic, bitis, "SQL bağlantısı yapılandırılmadı.");
  }

  const dateParams = {
    baslangic: toProcDate(baslangic),
    bitis: toProcDate(bitis),
  };

  let orderRows;
  try {
    orderRows = await runQuery(
      cfg.connection,
      cfg.queries.siparisMiktarlari,
      dateParams,
    );
  } catch (error) {
    return emptyReport(
      baslangic,
      bitis,
      `Sorgu çalışmadı. ${shortSqlError(error)}`,
    );
  }

  const [grupRows, urunRows, cariRows] = await Promise.all([
    runQuery(cfg.connection, cfg.queries.anaGruplar).catch(() => []),
    runQuery(cfg.connection, cfg.queries.urunler).catch(() => []),
    runQuery(cfg.connection, cfg.queries.cariler).catch(() => []),
  ]);
  return assembleReport({
    orderRows,
    grupRows,
    urunRows,
    cariRows,
    baslangic,
    bitis,
  });
}

ipcMain.handle("settings:get", async () => {
  const cfg = readConfig();
  const loaded = await loadAvailableCariler(cfg);
  return {
    ...toPublicConfig(cfg),
    availableCariler: loaded.cariler,
    cariError: loaded.error,
    configPath: require("./config.cjs").configPath(),
  };
});

ipcMain.handle("settings:save", async (_event, payload) => {
  const current = readConfig();
  const next = mergeSave(current, payload || {});
  writeConfig(next);
  const loaded = await loadAvailableCariler(next);
  return {
    ok: true,
    settings: {
      ...toPublicConfig(next),
      availableCariler: loaded.cariler,
      cariError: loaded.error,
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
