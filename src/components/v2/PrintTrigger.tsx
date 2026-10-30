'use client';

import { useEffect } from 'react';

/** Abre el cuadro de impresión del navegador al cargar (→ Guardar como PDF). */
export default function PrintTrigger() {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 600);
    return () => clearTimeout(t);
  }, []);
  return null;
}
