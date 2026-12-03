// i18n setup. Owner: chat 5. Namespaces are split per feature so chats don't edit the same file.
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enCommon from './locales/en/common.json';
import enDashboard from './locales/en/dashboard.json';
import enPassport from './locales/en/passport.json';
import enLanding from './locales/en/landing.json';
import arCommon from './locales/ar/common.json';
import arDashboard from './locales/ar/dashboard.json';
import arPassport from './locales/ar/passport.json';
import arLanding from './locales/ar/landing.json';
import type { Lang } from '../types';

export const namespaces = ['common', 'dashboard', 'passport', 'landing'] as const;

void i18n.use(initReactI18next).init({
  resources: {
    en: { common: enCommon, dashboard: enDashboard, passport: enPassport, landing: enLanding },
    ar: { common: arCommon, dashboard: arDashboard, passport: arPassport, landing: arLanding },
  },
  lng: 'en',
  fallbackLng: 'en',
  ns: namespaces,
  defaultNS: 'common',
  interpolation: { escapeValue: false },
});

/** Sets i18n language plus <html lang/dir>. */
export function applyLanguage(lang: Lang) {
  void i18n.changeLanguage(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

export default i18n;
