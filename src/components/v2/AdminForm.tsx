'use client';

import { useRouter } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';

type ServerAction = (args: { data: FormData }) => Promise<unknown>;

/** Formulario del admin: envía FormData a una server function y
 *  refresca los datos de la ruta al terminar. */
export default function AdminForm({ action, children, className, confirm }: {
  action: ServerAction;
  children: ReactNode;
  className?: string;
  confirm?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <form
      className={className}
      onSubmit={async (e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const form = e.currentTarget;
        setBusy(true);
        try {
          await action({ data: new FormData(form) });
          form.reset();
          await router.invalidate();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : 'Error al guardar');
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy} className="contents">
        {children}
      </fieldset>
    </form>
  );
}
