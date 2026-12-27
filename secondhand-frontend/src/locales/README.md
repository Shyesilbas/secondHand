# Locales & Internationalization Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`core`](../../../src/main/java/com/serhat/secondhand/core/README.md)
> - **Architecture Deep Dive:** [`docs/error-handling-and-contract-architecture.md`](../../../docs/error-handling-and-contract-architecture.md)

Turkish and English dictionaries (`tr/translation.json`, `en/translation.json`). The engine is set up in `src/i18n.js`.

## 1. Entry Points

| Entry | Role |
|---|---|
| `src/i18n.js` | `i18next` setup, language detection, lazy dictionary loading. `i18nReady` resolves when the active language is loaded; `main.jsx` renders after it. |
| `LanguageSwitcher`, `HeaderPreferences` | Header menu for guests, and the language row of the profile and mobile menus; both call `i18n.changeLanguage`. |
| `common/utils/locale.js` | `activeLocale()` for dates and numbers, `CONTENT_LOCALE` for Turkish casing of listing content. |

## 2. Module Rules
- **One file per visitor:** each dictionary is its own chunk; only the language on screen is downloaded. Never import a `translation.json` statically.
- **Writing copy:** `t('key', 'Türkçe varsayılan')`. The default is Turkish, equals the Turkish dictionary, and is never English. It speaks to the member as "sen", short and without "Lütfen" ("Tekrar dene."); only the admin panel uses "siz". Outside React use `i18n.t` with the same arguments.
- **Parity:** a new key goes into both files in the same change, with the same `{{placeholders}}`. Counted keys use `_one` / `_other` in English and may use `_other` only in Turkish. Delete a key together with its last use.
- **Admin panel exception:** the panel is Turkish only. Its `admin_*` keys live as inline defaults and are not in the dictionaries.
- **Language in requests:** `interceptors.js` sends the active language as `Accept-Language`, so backend messages match. The choice is stored under `i18nextLng` and mirrored to `<html lang>`.
- **Escaping:** React escapes values, so `interpolation.escapeValue` is off.
