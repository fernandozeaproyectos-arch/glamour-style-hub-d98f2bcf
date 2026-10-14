/** Reject broken Wikimedia covers before inserting or updating an article.
 * Fixed host and manual redirects keep this probe from becoming an SSRF proxy.
 * Reachability does not replace editorial verification of license or relevance.
 */
export async function validateCommonsCover(
  raw: string,
  request: typeof fetch = fetch,
): Promise<void> {
  const url = new URL(raw, "https://glamouryestilo.com");
  if (url.hostname !== "upload.wikimedia.org") return;
  if (url.protocol !== "https:" || url.username || url.password || url.port)
    throw new Error("La portada de Wikimedia debe usar HTTPS sin credenciales ni puerto.");
  let response: Response;
  try {
    response = await request(url.href, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
      headers: { Range: "bytes=0-1023" },
    });
  } catch {
    throw new Error(
      "No se pudo comprobar la portada de Wikimedia; verifica la URL antes de publicar.",
    );
  }
  try {
    if (!response.ok)
      throw new Error(
        `La portada de Wikimedia devuelve HTTP ${response.status}; no se guardó el cambio.`,
      );
    if (
      !/^image\/(jpeg|png|webp|gif|avif)(?:;|$)/i.test(response.headers.get("content-type") ?? "")
    )
      throw new Error("La URL de Wikimedia no devuelve una fotografía compatible.");
    const reader = response.body?.getReader();
    if (!reader) throw new Error("La portada de Wikimedia está vacía.");
    try {
      const chunk = await reader.read();
      if (chunk.done || !chunk.value?.byteLength)
        throw new Error("La portada de Wikimedia está vacía.");
    } finally {
      await reader.cancel();
    }
  } finally {
    if (response.body && !response.body.locked) await response.body.cancel().catch(() => {});
  }
}
