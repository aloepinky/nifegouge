import { useEffect } from 'react';

// The browser tab's title while a page is open, put back to the site's name when it closes.
// The server sends the same title to readers that run no script (netlify/edge-functions).
export const SITE_TITLE = 'Pink Sheet Mafia';

export function usePageTitle(title) {
  useEffect(() => {
    if (!title) return undefined;
    document.title = `${title} | ${SITE_TITLE}`;
    return () => { document.title = SITE_TITLE; };
  }, [title]);
}
