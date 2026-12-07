import { useEffect } from 'react';

export function useDocumentTitle(pageTitle?: string) {
  useEffect(() => {
    const base = 'YatraNest — Every Journey Finds Its Way';
    document.title = pageTitle ? `${pageTitle} | YatraNest` : base;
  }, [pageTitle]);
}
