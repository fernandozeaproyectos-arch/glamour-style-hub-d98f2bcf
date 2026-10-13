import { z } from "zod";
const validDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(v);
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
  });
export const agendaFilters = z.object({
  q: z.string().trim().max(150).optional(),
  country: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .optional(),
  region: z.string().max(100).optional(),
  city: z.string().max(160).optional(),
  venue: z.string().uuid().optional(),
  category: z.string().max(40).optional(),
  festival: z.string().max(240).optional(),
  from: validDate.optional(),
  to: validDate.optional(),
  free: z.boolean().optional(),
  available: z.boolean().optional(),
  page: z.number().int().min(0).max(10000).default(0),
  view: z.enum(["list", "calendar"]).default("list"),
});
export type AgendaFilters = z.infer<typeof agendaFilters>;
