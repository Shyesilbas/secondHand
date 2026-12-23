import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

// Each language file is a chunk of its own, so a visitor downloads only the language on screen.
const languageLoader = {
    type: 'backend',
    init: () => {},
    read: (language, _namespace, done) => {
        import(`./locales/${language}/translation.json`).then(
            (module) => done(null, module.default),
            (error) => done(error, null)
        );
    }
};

const syncDocumentLanguage = (language) => {
    if (language) document.documentElement.lang = language;
};

i18n.on('languageChanged', syncDocumentLanguage);

/** Resolves once the active language is loaded; main.jsx renders after it so no raw key flashes. */
export const i18nReady = i18n
    .use(languageLoader)
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        // Turkish holds every key; falling back to English from it would only download a second file.
        fallbackLng: (language) => (language?.startsWith('tr') ? ['tr'] : ['en']),
        supportedLngs: ['en', 'tr'],
        interpolation: {
            escapeValue: false // react already safes from xss
        }
    });

export default i18n;
