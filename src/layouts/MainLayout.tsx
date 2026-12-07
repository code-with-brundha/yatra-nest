import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { OfflineIndicator } from '../components/OfflineIndicator';
import { TravelAssistantWidget } from '../components/TravelAssistantWidget';

export const MainLayout: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9EF] text-[#252B29]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#174C3C] focus:text-[#FFF9EF] focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>

      <OfflineIndicator />
      <Navbar />

      <main id="main-content" className="flex-1">
        <Outlet />
      </main>

      <Footer />
      <TravelAssistantWidget />
    </div>
  );
};
