import { useEffect, useState } from "react";
import { getAPI } from "../lib/api";
import type { PublicSettings } from "../types";

type Props = {
  onBack: () => void;
};

const empty: PublicSettings = {
  connection: {
    host: "",
    port: 1433,
    database: "",
    user: "",
    encrypt: true,
    trustServerCertificate: true,
    hasPassword: false,
  },
  queries: {
    anaGruplar: "",
    urunler: "",
    cariler: "",
    siparisMiktarlari: "",
  },
  selectedCariKodlari: [],
  availableCariler: [],
};

export function AdminPage({ onBack }: Props) {
  const [settings, setSettings] = useState<PublicSettings>(empty);
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const s = await getAPI().getSettings();
      setSettings(s);
    })();
  }, []);

  async function save() {
    setBusy(true);
    setStatus(null);
    try {
      const res = await getAPI().saveSettings({
        connection: {
          host: settings.connection.host,
          port: settings.connection.port,
          database: settings.connection.database,
          user: settings.connection.user,
          password: password || undefined,
          encrypt: settings.connection.encrypt,
          trustServerCertificate: settings.connection.trustServerCertificate,
        },
        queries: settings.queries,
        selectedCariKodlari: settings.selectedCariKodlari,
      });
      setSettings(res.settings);
      setPassword("");
      setStatus("Ayarlar kaydedildi.");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Kayıt başarısız.");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    setStatus(null);
    try {
      const res = await getAPI().testConnection({
        host: settings.connection.host,
        port: settings.connection.port,
        database: settings.connection.database,
        user: settings.connection.user,
        password: password || undefined,
        encrypt: settings.connection.encrypt,
        trustServerCertificate: settings.connection.trustServerCertificate,
      });
      setStatus(res.ok ? "Bağlantı başarılı." : `Bağlantı hatası: ${res.error}`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Test başarısız.");
    } finally {
      setBusy(false);
    }
  }

  function toggleCari(kod: string) {
    setSettings((prev) => {
      const has = prev.selectedCariKodlari.includes(kod);
      return {
        ...prev,
        selectedCariKodlari: has
          ? prev.selectedCariKodlari.filter((k) => k !== kod)
          : [...prev.selectedCariKodlari, kod],
      };
    });
  }

  return (
    <div className="admin">
      <header className="admin-top">
        <div className="admin-brand">
          <img src="./bagci-logo.png" alt="Bağcı" className="logo-sm" />
          <div>
            <h1>Ayarlar</h1>
            <p>SQL Server / Mikro bağlantısı, sorgular ve cari sütunları</p>
          </div>
        </div>
        <button type="button" className="btn ghost" onClick={onBack}>
          Rapora dön
        </button>
      </header>

      <section className="admin-card">
        <h2>SQL bağlantısı</h2>
        <div className="form-grid">
          <label>
            Host
            <input
              value={settings.connection.host}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  connection: { ...settings.connection, host: e.target.value },
                })
              }
              placeholder="192.168.1.10"
            />
          </label>
          <label>
            Port
            <input
              type="number"
              value={settings.connection.port}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  connection: {
                    ...settings.connection,
                    port: Number(e.target.value) || 1433,
                  },
                })
              }
            />
          </label>
          <label>
            Veritabanı
            <input
              value={settings.connection.database}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  connection: {
                    ...settings.connection,
                    database: e.target.value,
                  },
                })
              }
            />
          </label>
          <label>
            Kullanıcı
            <input
              value={settings.connection.user}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  connection: { ...settings.connection, user: e.target.value },
                })
              }
            />
          </label>
          <label className="span-2">
            Şifre
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                settings.connection.hasPassword
                  ? "Kayıtlı şifre var — değiştirmek için yazın"
                  : "SQL şifresi"
              }
              autoComplete="off"
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={settings.connection.encrypt}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  connection: {
                    ...settings.connection,
                    encrypt: e.target.checked,
                  },
                })
              }
            />
            Encrypt
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={settings.connection.trustServerCertificate}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  connection: {
                    ...settings.connection,
                    trustServerCertificate: e.target.checked,
                  },
                })
              }
            />
            Trust server certificate
          </label>
        </div>
        <div className="admin-actions">
          <button type="button" className="btn secondary" disabled={busy} onClick={() => void test()}>
            Bağlantıyı test et
          </button>
          <button type="button" className="btn primary" disabled={busy} onClick={() => void save()}>
            Kaydet
          </button>
        </div>
        {settings.configPath ? (
          <p className="hint">Yerel config: {settings.configPath}</p>
        ) : null}
        {settings.crypto ? (
          <p className="hint">
            Şifre / kullanıcı kaydı:{" "}
            {settings.crypto.mode === "safeStorage"
              ? "OS korumalı (Windows DPAPI / Keychain)"
              : "yerel AES anahtarı"}
            {settings.crypto.keyFile
              ? ` — anahtar: ${settings.crypto.keyFile}`
              : ""}
          </p>
        ) : null}
      </section>

      <section className="admin-card">
        <h2>Cari sütunları</h2>
        <p className="hint">Raporda görünecek şube / cari kolonlarını seçin.</p>
        <div className="cari-list">
          {settings.availableCariler.map((c) => (
            <label key={c.kod} className="check">
              <input
                type="checkbox"
                checked={settings.selectedCariKodlari.includes(c.kod)}
                onChange={() => toggleCari(c.kod)}
              />
              <span>
                <strong>{c.ad}</strong>
                <small>{c.kod}</small>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="admin-card">
        <h2>SQL sorguları</h2>
        <p className="hint">
          Mikro şeması netleşince bu metinleri güncelleyin; yeniden dağıtım gerekmez.
        </p>
        <div className="query-docs">
          <strong>Beklenen kolonlar (hepsi Mikro SQL)</strong>
          <ul>
            <li>
              <code>anaGruplar</code>: <code>kod</code>, <code>ad</code>,{" "}
              <code>yaspasta</code> (0/1)
            </li>
            <li>
              <code>urunler</code> (stoklar + görsel): <code>kod</code>,{" "}
              <code>ad</code>, <code>grup_kod</code>, <code>numara_pasta</code>{" "}
              (0/1), görsel: <code>image</code> / <code>image_src</code> /{" "}
              <code>image_url</code> / <code>image_path</code> / <code>resim</code>{" "}
              / <code>sto_resim</code> (binary/base64 <em>veya</em> URL/yol). Aynı
              ad sonunda N0–N3 → boy satırlı tablo; tek ad (numara değil) →
              aynı Yaşpasta formunda ayrı tablo.
            </li>
            <li>
              <code>cariler</code>: <code>kod</code>, <code>ad</code>
            </li>
            <li>
              <code>siparisMiktarlari</code>: <code>urun_kod</code>,{" "}
              <code>boy</code> (N0–N3 veya boş), <code>cari_kod</code>,{" "}
              <code>miktar</code>. <strong>Yalnız açık siparişler</strong>{" "}
              (kapanmış hariç). Tarih: <code>@baslangic</code>,{" "}
              <code>@bitis</code> (rapor UI’dan).
            </li>
          </ul>
        </div>
        {(
          [
            ["anaGruplar", "Ana gruplar"],
            ["urunler", "Ürünler (+ görsel)"],
            ["cariler", "Cariler"],
            ["siparisMiktarlari", "Sipariş miktarları"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="query-label">
            {label}
            <textarea
              rows={8}
              value={settings.queries[key]}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  queries: { ...settings.queries, [key]: e.target.value },
                })
              }
              spellCheck={false}
            />
          </label>
        ))}
        <div className="admin-actions">
          <button type="button" className="btn primary" disabled={busy} onClick={() => void save()}>
            Sorguları kaydet
          </button>
        </div>
      </section>

      {status ? <div className="status-bar">{status}</div> : null}
    </div>
  );
}
