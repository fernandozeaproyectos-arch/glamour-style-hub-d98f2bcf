import { Slot } from "@radix-ui/react-slot";
import type { ButtonHTMLAttributes } from "react";

export default function Button({ asChild = false, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean }) {
  const Component = asChild ? Slot : "button";
  return <Component {...props} className={`inline-flex items-center justify-center gap-2 rounded-full border border-line-gold bg-gold px-6 py-3 text-sm font-semibold text-ink transition hover:bg-gold-hi focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-70 disabled:cursor-wait ${className}`} />;
}
