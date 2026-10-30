/* ============================================================
   Autenticación de los hooks automáticos (cron).
   Acepta el secreto por header x-cron-secret o ?secret=...
   y lo compara con CRON_SECRET (si existe) o con el valor
   guardado en la tabla privada ge_config (lo usa el cron de
   la base de datos, que no conoce las variables de entorno).
   ============================================================ */
import { dbWrite } from '@/lib/v2/db.server';

export async function cronAuthorized(req: Request): Promise<boolean> {
  const url = new URL(req.url);
  const given = req.headers.get('x-cron-secret') ?? url.searchParams.get('secret');
  if (!given) return false;

  const envSecret = process.env.CRON_SECRET;
  if (envSecret && given === envSecret) return true;

  try {
    const db = await dbWrite();
    const { data } = await db.from('ge_config').select('value').eq('key', 'cron_secret').maybeSingle();
    return !!data?.value && given === data.value;
  } catch {
    return false;
  }
}
