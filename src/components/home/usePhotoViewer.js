import { useCallback, useEffect, useRef, useState } from 'react';

// Where the opened photo rests: centred, a little above the middle.
const finalBox = () => {
  const size = Math.round(Math.min(320, window.innerWidth * 0.68, window.innerHeight * 0.48));
  return { size, left: Math.round((window.innerWidth - size) / 2), top: Math.round((window.innerHeight - size) / 2 - 40) };
};
// `attr` is the data attribute on each clickable photo (value = the item's key), used to find
// where the photo is now when the viewer closes.
export const usePhotoViewer = (attr) => {
  const [viewer, setViewer] = useState(null);
  const closeTimer = useRef(0);

  // item: { key, photo, name, subtitle, extra }
  const openPhoto = useCallback((item, el) => {
    clearTimeout(closeTimer.current);
    setViewer({ item, box: finalBox(), from: el.getBoundingClientRect(), phase: 'start' });
    // Two frames: the first paints the ring on the photo, the second animates it to the centre.
    requestAnimationFrame(() => requestAnimationFrame(() => setViewer((v) => v && { ...v, phase: 'open' })));
  }, []);

  const closePhoto = useCallback(() => {
    setViewer((v) => {
      if (!v || v.phase === 'closing') return v;
      // Shrink back to where the photo is now (the page may have moved).
      const el = document.querySelector(`[${attr}="${CSS.escape(v.item.key)}"]`);
      return { ...v, phase: 'closing', from: el ? el.getBoundingClientRect() : v.from };
    });
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setViewer(null), 520);
  }, [attr]);

  useEffect(() => {
    if (!viewer) return undefined;
    const onKey = (e) => e.key === 'Escape' && closePhoto();
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', closePhoto, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', closePhoto);
    };
  }, [viewer, closePhoto]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  return { viewer, openPhoto, closePhoto, viewedKey: viewer ? viewer.item.key : null };
};
