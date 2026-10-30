'use client';

import { useEffect } from 'react';

/** Observa [data-reveal] y les agrega .is-revealed al entrar en pantalla. */
export default function ScrollReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-revealed');
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -4% 0px' }
    );
    const scan = () => {
      document.querySelectorAll('[data-reveal]:not(.is-revealed)').forEach((el) => io.observe(el));
    };
    // Espera a que termine la hidratación de React antes de tocar clases:
    // si el observer dispara antes, el HTML del servidor y el del cliente
    // difieren (aviso de hydration mismatch).
    const t = window.setTimeout(scan, 400);
    const mo = new MutationObserver(() => scan());
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.clearTimeout(t);
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  return null;
}
