# Stork Edit

Portal do podglądu, edycji i eksportu adnotacji zdjęć z loggerów GPS bocianów białych.

**Frontend (GitHub Pages):** [https://jankowiakl.github.io/stork_edit/](https://jankowiakl.github.io/stork_edit/)

- podgląd lotu (zdjęcie + mapa + GPS)
- edycja adnotacji ze schematem pól i historią zmian
- tabela, tablica postępu, eksport
- role: admin / coordinator / annotator / viewer

Repozytorium: [jankowiakl/stork_edit](https://github.com/jankowiakl/stork_edit)

Zdjęcia JPG są w osobnym repozytorium [stork-log-photos](https://github.com/jankowiakl/stork-log-photos) — tu zostają tylko metadane (`filename`, URL, rozmiar).

## Stack

React 19, TanStack Start, Tailwind, Leaflet, PostgreSQL (lokalnie PGLite).

Statyczny viewer na GitHub Pages leży w `docs/index.html` (ten sam układ co `index-adaptive`).

## Dane

| Źródło | Gdzie |
| --- | --- |
| Osobniki, zdjęcia, GPS (seed) | `src/data/*.json` i `data/seed-*.json` |
| Arkusz źródłowy | `attachments/storks_photos_dane.xlsx` |
| Migracja SQL | `migrations/0002_stork.sql` |
| Plan serwera QNAP | [`deploy/README.md`](deploy/README.md) |

Importer: `scripts/convert-excel.py`.

## Uruchomienie

```bash
npm install
npm run dev
```

Pierwsze konto, które się zarejestruje, zostaje administratorem.

## Docelowe wdrożenie

Tak jak Sieweczka:

1. frontend na GitHub Pages (`https://jankowiakl.github.io/stork_edit`)
2. backend Node + PostgreSQL na QNAP
3. Google Sheet zostaje archiwum — SQL jest jedynym źródłem

Szczegóły: [`deploy/README.md`](deploy/README.md).
