# Bağcı Sipariş Raporu (masaüstü)

İç ağda çalışan Electron + React masaüstü uygulaması. Mikro / SQL Server’a LAN üzerinden bağlanır. **Giriş yok.**

## Özellikler

- Sol menüde ana gruplar; bir grup formu aynı anda
- Yaşpasta: N0–N3 boy satırları (+ numara pastalar)
- Diğer gruplar: ürün başına tek satır
- Sütunlar: ayarlardan seçilen cariler + TOPLAM
- Ayarlar: SQL host/port/db/user/password, encrypt/trust, düzenlenebilir sorgular, cari seçimi
- Config yerel dosyada (`userData/bagci-siparis-config.json`)
- SQL yok/hata → örnek veri + soft-fail banner

## Çalıştırma (geliştirme)

```bash
cd bagci-siparis
npm install
npm run dev
```

Sadece UI önizleme (Electron olmadan, mock + localStorage):

```bash
npm run dev:web
```

## Windows paket

Bu Linux ortamında Windows installer üretilmeyebilir. Windows PC’de:

```bash
npm install
npm run dist
```

Çıktı: `release/` altında NSIS installer + portable exe (`Bagci-Siparis-…`).

Paketlenmiş uygulamayı çalıştırmak için (build sonrası):

```bash
npm run build
npm start
```

## Notlar

- Mikro şema placeholder sorgularla gelir; ayarlardan düzeltin.
- SQL şifresi istemciye geri dönmez; boş bırakılırsa kayıtlı şifre korunur.
