/* ============================================================
   Capa de datos 2.0 — SOLO SERVIDOR (loaders, server functions
   y rutas API). Nunca importar desde componentes de cliente.
   ============================================================ */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

let _read: SupabaseClient<Database> | null = null;

/** Cliente de lectura pública (publishable key, RLS aplica). */
export function dbRead(): SupabaseClient<Database> {
  if (!_read) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error('Faltan SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY');
    _read = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _read;
}

/** Cliente con permisos de servicio (escrituras del admin y del cron).
 *  Se carga de forma dinámica para no entrar en el grafo del cliente. */
export async function dbWrite(): Promise<SupabaseClient<Database>> {
  const mod = await import('@/integrations/supabase/client.server');
  return mod.supabaseAdmin as unknown as SupabaseClient<Database>;
}
