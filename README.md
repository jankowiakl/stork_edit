# Stork Edit

Portal opisów zdjęć z kamer GPS bocianów białych — ten sam, co w podglądzie: mapa, animacja, edycja, tabela, postęp, eksport, użytkownicy.

**Strona:** [https://jankowiakl.github.io/stork_edit/](https://jankowiakl.github.io/stork_edit/)

## Co jest na GitHubie (frontend)

GitHub Pages serwuje gotowy portal:

- `index.html` + `assets/` — aplikacja (podgląd, ⚙, menu, tabela, postęp, eksport)
- `data/*.json` — katalog 3175 zdjęć i GPS (publiczny odczyt)
- `config.js` — tu wpisujesz adres API na NAS

Zdjęcia JPG są w [stork-log-photos](https://github.com/jankowiakl/stork-log-photos).

## Baza i API na NAS

Jak Sieweczka: frontend na GitHubie, SQL na serwerze.

```yaml
# compose.yaml
# port 18444 — osobny od Sieweczki
```

1. Skopiuj JPG z `stork-log-photos` do katalogu zdjęć na NAS.
2. W `compose.yaml` ustaw hasło Postgres i `JWT_SECRET`.
3. Uruchom stack `db` + `api`.
4. W `config.js` ustaw:

```js
window.STORK_CONFIG = {
  apiBase: "https://TWOJ-NAS:18444"
};
```

Pierwsze konto, które się zarejestruje, zostaje administratorem.

Schemat SQL: `api/schema.sql`.
Importer startuje sam, jeśli baza jest pusta (`data/seed-*.json`).

Google Sheet zostaw jako archiwum — SQL jest jedynym źródłem.

## Menu na stronie

Przycisk **Menu** (lewy górny róg): Podgląd, Tabela, Postęp, Eksport, Użytkownicy, Logowanie.
Ustawienia podglądu (prędkość, mapa, GPS, muzyka, suwak) są pod **⚙** na zdjęciu.
