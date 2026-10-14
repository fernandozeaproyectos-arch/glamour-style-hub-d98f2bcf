export async function authorizedCoverCycle(request: Request): Promise<boolean> {
  const expected = process.env.EDITORIAL_CRON_SECRET;
  const supplied = request.headers.get("x-editorial-key") ?? "";
  if (!expected || supplied.length > 1024) return false;
  const hash = (s: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  const [a, b] = await Promise.all([hash(expected), hash(supplied)]);
  let diff = 0;
  const x = new Uint8Array(a),
    y = new Uint8Array(b);
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
