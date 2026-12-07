import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

export const OfflineIndicator: React.FC = () => {
  const { t } = useLanguage();
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);

    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-[#252B29] text-[#FFF9EF] px-4 py-2 text-xs sm:text-sm font-medium flex items-center justify-center gap-2 border-b border-[#E98B32]/40"
    >
      <WifiOff className="w-4 h-4 text-[#E98B32] shrink-0" aria-hidden="true" />
      <span>
        {t(
          'offline.banner',
          'You are offline. Viewing previously cached YatraNest pages; live booking updates require internet.'
        )}
      </span>
    </div>
  );
};
