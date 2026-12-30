'use client';

import { useEffect } from 'react';

/** Opens `href` once, when the page loads. */
export function OpenAppOnLoad({ href }: { href: string }) {
  useEffect(() => {
    window.location.href = href;
  }, [href]);

  return null;
}
