# Stork Edit — serwer i migracja

Portal działa w tej aplikacji (podgląd + edycja + tabela + postęp + eksport + użytkownicy).
Poniżej jest plan przeniesienia na QNAP / Docker tak jak Sieweczka: frontend na GitHub Pages (`jankowiakl/stork_edit`), backend Node + PostgreSQL na NAS.

## 1. Baza `stork_edit`

Schemat jest w `migrations/0002_stork.sql`. Tabele:

- `individuals`, `photos`, `photo_annotations`, `annotation_history`
- `gps_tracks` (uproszczona trasa JSON na osobnika)
- `profiles`, `user_individual_access`, `invites`, `audit_log`

Zdjęć **nie** ładujemy do PostgreSQL. W SQL zostają `filename`, `photo_url`, rozmiar i później SHA-256.

## 2. Skopiowanie JPG na serwer

Na NAS, w katalogu trwałym (np. `/share/CACHEDEV1_DATA/stork_edit/photos`):

```bash
git clone --depth 1 https://github.com/jankowiakl/stork-log-photos.git /tmp/stork-log-photos
mkdir -p /data/photos
cp /tmp/stork-log-photos/*.jpg /data/photos/
# potem: sha256sum i raport brakujących plików
```

Importer z Excela (`scripts/convert-excel.py`) już znormalizował 3176 rekordów i oznaczył duplikat:

`1d00000980_20250818_020000_Delay+5s_1024x768_Cam00_00.jpg`

Raport: `data/migration-report.json`.

## 3. GPS

Źródło: `https://raw.githubusercontent.com/jankowiakl/stork-migration-page/main/data_clear30m.txt` (ok. 48 tys. punktów).
Skrypt `scripts/convert-excel.py` zrzuca uproszczone trasy do `data/seed-gps.json`.
Na serwerze docelowym można wgrać pełny TSV do `gps_tracks` albo do tabeli punktowej.

## 4. Użytkownicy

Tak jak w Sieweczce: role `admin` / `coordinator` / `annotator` / `viewer`.
Pierwsze konto, które się zarejestruje, zostaje administratorem.
Administrator wysyła zaproszenie (e-mail + rola + lista osobników). Osoba loguje się Google, X albo e-mailem.

## 5. Docker (szkic jak Sieweczka)

```yaml
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_DB: stork_edit
      POSTGRES_PASSWORD: zmień-to
    volumes: [stork_pg:/var/lib/postgresql/data]
  api:
    build: ./api
    environment:
      DATABASE_URL: postgres://postgres:zmień-to@db:5432/stork_edit
      PHOTO_DIR: /data/photos
      JWT_SECRET: zmień-to
      CORS_ORIGIN: https://jankowiakl.github.io
    volumes: [/share/stork_edit/photos:/data/photos]
    ports: ["18444:3000"]
volumes:
  stork_pg:
```

Frontend GitHub Pages wskazuje `PUBLIC_API_URL` na `https://bielik.myqnapcloud.com:18444` (port osobny od Sieweczki).

## 6. Google Sheet

Po migracji Sheet zostaje archiwum. SQL jest jedynym źródłem, żeby nie powstały dwie rozbieżne bazy.
