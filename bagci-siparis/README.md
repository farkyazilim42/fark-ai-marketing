# Bağcı Sipariş Raporu (masaüstü)

İç ağda çalışan Electron + React masaüstü uygulaması. Mikro / SQL Server’a LAN üzerinden bağlanır. **Giriş yok.**

## Özellikler

- Sol menüde ana gruplar; bir grup formu aynı anda
- Yaşpasta: N0–N3 boy satırlı tablo + numara pastalar; **tek adlı** ürünler (N/numara yok) aynı formda **ayrı tablo** (resim, ad, cari, toplam)
- Diğer gruplar: ürün başına tek satır
- Sütunlar: ayarlardan seçilen cariler + TOPLAM
- Ayarlar: SQL host/port/db/user/password, encrypt/trust, düzenlenebilir sorgular, cari seçimi
- **Yazdır**: aktif grup formu A4 (`window.print` + print CSS; Yaşpasta yatay)
- Config yerel dosyada; SQL şifresi / kullanıcı **diskte şifreli**
- Sipariş verisi `dbo.sp_SiparisOperasyonlari`; tarihler `yyyymmdd` (`@baslangic`, `@bitis`). Açık siparişi olmayan grup listelenmez
- SQL yok veya sorgu hatası → boş form ve kısa hata. Örnek satır ve harf görseli yok

## Çalıştırma (geliştirme)

```bash
cd bagci-siparis
npm install
npm run dev
```

Sadece UI önizleme (Electron olmadan SQL çalışmaz; form boş kalır, localStorage — şifreleme yok):

```bash
npm run dev:web
```

## Config şifreleme (masaüstü)

Kaydet (`Kaydet`) sonrası `userData/bagci-siparis-config.json` içinde **plaintext password yok**.

| Alan | Diskte |
|------|--------|
| `password` | `passwordEnc` (ciphertext blob) |
| `user` | `userEnc` (ciphertext blob) |
| host / port / database | düz metin (bağlantı teşhisi için) |

### Anahtar nasıl üretilir / nerede tutulur?

1. **Tercih: Electron `safeStorage`**
   - Windows: **DPAPI** (oturum açmış Windows kullanıcısına bağlı)
   - macOS: Keychain
   - Linux: Secret Service / libsecret (varsa)
   - Uygulama anahtarı ayrıca dosyaya yazılmaz; OS şifre çözmeyi yönetir.

2. **Yedek: yerel AES-256-GCM**
   - `safeStorage` yoksa (ör. keyring’siz Linux) rastgele 32 bayt anahtar
     `userData/bagci-siparis-local.key` dosyasına yazılır (`0600`).
   - Anahtar makineden dışarı çıkmaz; config tek başına başka PC’de açılamaz.

Eski düz metin config ilk okumada otomatik şifreli forma migrate edilir.

Kod: `electron/secrets.cjs`, `electron/config.cjs`.

## Windows paket (kullanıcı kurulumu)

### Bu cloud VM’de

- `npx electron-builder --win portable` **başarılı**: `bagci-siparis/release/Bagci-Siparis-1.0.0-win-x64.exe` (~109 MB, unsigned PE portable). `release/` gitignore’da; repoya commit edilmez.
- **NSIS installer** bu Linux ortamında **Wine gerektirir** (`spawn wine ENOENT`) — installer üretilemedi.

### Windows 10/11 PC’de (önerilen tam paket)

```bash
git clone <repo> && cd fark-ai-marketing
git checkout cursor/bagci-mikro-images-8f69
cd bagci-siparis
npm install
npm run dist
```

Çıktı: `bagci-siparis/release/` altında NSIS installer + portable (`Bagci-Siparis-…-win-x64.exe`).

### Kurulum sonrası deneme

1. Portable veya installer exe’yi çalıştırın.
2. **Ayarlar** → SQL host / port / db / user / password → **Bağlantıyı test et** → **Kaydet** (şifre diskte şifreli).
3. Rapor: tarih aralığı + **Uygula**; grup formu + **Yazdır**.

```bash
npm run build && npm start
```

## Notlar

- Mikro şema placeholder sorgularla gelir; ayarlardan düzeltin.
- SQL şifresi istemciye geri dönmez; boş bırakılırsa kayıtlı şifre korunur.
- Web önizleme (`dev:web`) şifreyi localStorage’da tutar — yalnızca UI denemesi içindir.
