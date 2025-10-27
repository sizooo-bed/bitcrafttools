// src/lib/icons.ts
export const DEFAULT_ICON = '/images/default.png';

/**
 * on:error handler "one-shot":
 * - évite la boucle (marque l'img)
 * - force l’icône par défaut
 * - retire srcset pour éviter les warnings "Dropped srcset candidate"
 */
export function onImgErrorOnce(e: Event) {
  const img = e.target as HTMLImageElement | null;
  if (!img) return;
  if (img.dataset.fallback === '1') return;
  img.dataset.fallback = '1';
  img.removeAttribute('srcset');
  img.src = DEFAULT_ICON;
}
