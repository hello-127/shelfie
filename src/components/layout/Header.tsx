import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import { useStore } from '../../state/store';
import type { Role } from '../../types';
import { Logo } from '../ui';

const roles: Role[] = ['supplier', 'importer', 'warehouse', 'retailer', 'rescue', 'public'];
const nav = [
  { to: '/dashboard', key: 'dashboard' },
  { to: '/scan', key: 'scan' },
  { to: '/stickers', key: 'stickers' },
  { to: '/impact', key: 'impact' },
  { to: '/foods', key: 'foods' },
] as const;

export function Header() {
  const { t } = useTranslation();
  const role = useStore((s) => s.role);
  const setRole = useStore((s) => s.setRole);
  const language = useStore((s) => s.language);
  const setLanguage = useStore((s) => s.setLanguage);

  return (
    <header className="sticky top-0 z-30 border-b border-peach/70 bg-cream/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link to="/" aria-label={`Shelfie - ${t('nav.home')}`}><Logo size={34} /></Link>
        <nav className="flex flex-wrap gap-1 text-sm font-medium">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) => `rounded-lg px-3 py-1.5 transition-colors ${isActive ? 'bg-peach text-burgundy' : 'text-ink/75 hover:text-burgundy'}`}
            >
              {t(`nav.${n.key}`)}
            </NavLink>
          ))}
        </nav>
        <div className="ms-auto flex items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-ink/70">
            <span className="hidden sm:inline">{t('role.label')}</span>
            <select
              data-testid="role-switcher"
              aria-label={t('role.label')}
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="rounded-xl border border-peach bg-white px-3 py-1.5 text-sm text-ink"
            >
              {roles.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
            </select>
          </label>
          <button
            data-testid="lang-toggle"
            onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
            title={t('language.label')}
            lang={language === 'en' ? 'ar' : 'en'}
            className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy px-3 py-1.5 text-sm font-semibold text-white hover:bg-burgundy/90"
          >
            <Languages size={16} aria-hidden />
            {t('language.toggle')}
          </button>
        </div>
      </div>
    </header>
  );
}
