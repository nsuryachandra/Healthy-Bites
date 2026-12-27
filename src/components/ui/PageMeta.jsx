import { useEffect } from 'react';
import { BRAND } from '@/utils/constants';

/**
 * Updates document title and meta description for SEO and accessibility.
 * Brand name always appears first so browser tabs never truncate "Healthy Bites".
 */
export function PageMeta({ title, description }) {
  useEffect(() => {
    const cleanTitle = title?.trim();
    const fullTitle =
      !cleanTitle || cleanTitle.toLowerCase() === BRAND.name.toLowerCase()
        ? BRAND.name
        : `${BRAND.name} — ${cleanTitle}`;
    document.title = fullTitle;

    if (description) {
      let tag = document.querySelector('meta[name="description"]');
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute('name', 'description');
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', description);
    }
  }, [title, description]);

  return null;
}
