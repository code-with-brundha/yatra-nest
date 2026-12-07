import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bell, Globe, Heart, LogOut, Menu, X } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../contexts/LanguageContext';
import { LANGUAGE_LABELS } from '../data/translations';
import { notificationService } from '../services/notificationService';
import type { AppLanguage } from '../types/travel';

export const Navbar: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const navigate = useNavigate();
  const { currentUser, isAuthenticated, isEmailVerified, role, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  const navLinks = [
    { to: '/', label: t('nav.home', 'Home') },
    { to: '/destinations', label: t('nav.destinations', 'Destinations') },
    { to: '/states', label: t('nav.states', 'States') },
    { to: '/packages', label: t('nav.packages', 'Packages') },
    { to: '/offers', label: t('nav.offers', 'Offers') },
    { to: '/support', label: t('nav.support', 'Support') },
    { to: '/about', label: t('nav.about', 'About Us') },
    { to: '/contact', label: t('nav.contact', 'Contact') },
  ];

  useEffect(() => {
    if (!currentUser || !isEmailVerified) {
      setUnreadCount(0);
      return;
    }
    let active = true;
    notificationService
      .listUserNotifications(currentUser.uid)
      .then((list) => {
        if (active) {
          setUnreadCount(list.filter((n) => !n.isRead).length);
        }
      })
      .catch(() => {
        if (active) setUnreadCount(0);
      });
    return () => {
      active = false;
    };
  }, [currentUser, isEmailVerified]);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 py-1 border-b-2 ${
      isActive
        ? 'text-[#174C3C] border-[#E98B32]'
        : 'text-[#252B29]/80 border-transparent hover:text-[#174C3C] hover:border-[#174C3C]/30'
    }`;

  const handleSignOut = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FFF9EF]/95 backdrop-blur-md border-b border-[#174C3C]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32] rounded-md shrink-0"
          aria-label="YatraNest Home"
        >
          <BrandMark />
        </Link>

        <nav aria-label="Main navigation" className="hidden xl:flex items-center gap-5">
          {navLinks.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Language Switcher */}
          <label className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#174C3C]/15 bg-white text-xs font-medium text-[#174C3C]">
            <Globe className="w-3.5 h-3.5 text-[#E98B32]" aria-hidden="true" />
            <select
              aria-label="Select language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as AppLanguage)}
              className="bg-transparent focus:outline-none cursor-pointer text-xs font-semibold"
            >
              {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_LABELS[code].shortLabel}
                </option>
              ))}
            </select>
          </label>

          {isAuthenticated && isEmailVerified && (
            <div className="hidden sm:flex items-center gap-1.5">
              <Link
                to="/wishlist"
                aria-label={t('nav.wishlist', 'Wishlist')}
                title={t('nav.wishlist', 'Wishlist')}
                className="w-9 h-9 rounded-lg border border-[#174C3C]/15 bg-white text-[#174C3C] hover:border-[#E98B32] hover:text-[#C96F48] inline-flex items-center justify-center transition-colors"
              >
                <Heart className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/notifications"
                aria-label={t('nav.notifications', 'Notifications')}
                title={t('nav.notifications', 'Notifications')}
                className="relative w-9 h-9 rounded-lg border border-[#174C3C]/15 bg-white text-[#174C3C] hover:border-[#E98B32] inline-flex items-center justify-center transition-colors"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C96F48] text-[#FFF9EF] text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
            </div>
          )}

          <div className="hidden lg:flex items-center gap-2.5">
            {!isAuthenticated ? (
              <>
                <NavLink
                  to="/login"
                  className="text-sm font-medium text-[#174C3C] hover:text-[#E98B32] transition-colors whitespace-nowrap shrink-0 px-2 py-1.5"
                >
                  {t('nav.login', 'Login')}
                </NavLink>
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-[#FFF9EF] bg-[#174C3C] hover:bg-[#10372B] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32]"
                >
                  {t('nav.signup', 'Sign Up')}
                </Link>
              </>
            ) : !isEmailVerified ? (
              <>
                <Link
                  to="/verify-email"
                  className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-[#252B29] bg-[#E98B32] hover:bg-[#D47822] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Verify Email
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#174C3C] hover:text-[#C96F48] px-2 py-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  {t('nav.signout', 'Sign Out')}
                </button>
              </>
            ) : (
              <>
                <Link
                  to={role === 'admin' ? '/admin' : '/dashboard'}
                  className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-[#FFF9EF] bg-[#174C3C] hover:bg-[#10372B] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {role === 'admin' ? t('nav.admin', 'Admin Portal') : t('nav.dashboard', 'Dashboard')}
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#174C3C] hover:text-[#C96F48] px-2 py-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  {t('nav.signout', 'Sign Out')}
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="xl:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#174C3C] hover:bg-[#174C3C]/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32]"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          id="mobile-nav-menu"
          className="xl:hidden border-t border-[#174C3C]/10 bg-[#FFF9EF] px-4 py-5 space-y-2 shadow-lg"
        >
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#174C3C]/10 sm:hidden">
            <span className="text-xs font-semibold text-[#525B58]">Language</span>
            <div className="flex items-center gap-1.5">
              {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLanguage(code)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                    language === code
                      ? 'bg-[#174C3C] text-[#FFF9EF]'
                      : 'bg-white border border-[#174C3C]/15 text-[#174C3C]'
                  }`}
                >
                  {LANGUAGE_LABELS[code].shortLabel}
                </button>
              ))}
            </div>
          </div>

          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#174C3C]/10 text-[#174C3C] font-semibold'
                      : 'text-[#252B29] hover:bg-[#174C3C]/5'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            {isAuthenticated && isEmailVerified && (
              <>
                <NavLink
                  to="/wishlist"
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-[#252B29] hover:bg-[#174C3C]/5"
                >
                  {t('nav.wishlist', 'Wishlist')}
                </NavLink>
                <NavLink
                  to="/notifications"
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-[#252B29] hover:bg-[#174C3C]/5"
                >
                  {t('nav.notifications', 'Notifications')} {unreadCount > 0 ? `(${unreadCount})` : ''}
                </NavLink>
              </>
            )}
          </nav>

          {!isAuthenticated ? (
            <div className="pt-4 mt-3 border-t border-[#174C3C]/10 grid grid-cols-2 gap-3">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center justify-center py-3 px-4 rounded-lg border border-[#174C3C]/25 text-sm font-semibold text-[#174C3C] hover:bg-[#174C3C]/5 transition-colors"
              >
                {t('nav.login', 'Login')}
              </Link>
              <Link
                to="/signup"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center justify-center py-3 px-4 rounded-lg bg-[#174C3C] text-sm font-semibold text-[#FFF9EF] hover:bg-[#10372B] transition-colors"
              >
                {t('nav.signup', 'Sign Up')}
              </Link>
            </div>
          ) : (
            <div className="pt-4 mt-3 border-t border-[#174C3C]/10 grid grid-cols-2 gap-3">
              <Link
                to={
                  !isEmailVerified
                    ? '/verify-email'
                    : role === 'admin'
                      ? '/admin'
                      : '/dashboard'
                }
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center justify-center py-3 px-4 rounded-lg bg-[#174C3C] text-sm font-semibold text-[#FFF9EF] hover:bg-[#10372B] transition-colors"
              >
                {!isEmailVerified
                  ? 'Verify Email'
                  : role === 'admin'
                    ? t('nav.admin', 'Admin Portal')
                    : t('nav.dashboard', 'Dashboard')}
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-lg border border-[#174C3C]/25 text-sm font-semibold text-[#174C3C] hover:bg-[#174C3C]/5 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                {t('nav.signout', 'Sign Out')}
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
