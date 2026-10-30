/* Captura el último error de servidor para que server.ts pueda
   registrarlo cuando h3 lo traga en una respuesta 500 genérica. */

let lastError: unknown;

export function captureError(error: unknown): void {
  lastError = error;
}

export function consumeLastCapturedError(): unknown {
  const e = lastError;
  lastError = undefined;
  return e;
}

// Captura global de rechazos no manejados en el runtime de servidor.
if (typeof globalThis !== "undefined") {
  globalThis.addEventListener?.("unhandledrejection", (ev) => {
    captureError((ev as PromiseRejectionEvent).reason);
  });
}
