import { z } from "zod";
import { publicHttpsUrl } from "../editorial/policy";
const url = z
  .string()
  .refine(publicHttpsUrl, "URL pública HTTPS obligatoria")
  .refine(
    (v) =>
      ![...new URL(v).searchParams.keys()].some((k) => /apikey|token|secret|password/i.test(k)),
    "No guardar claves en URLs",
  );
export const venueSchema = z
  .object({
    id: z.string().uuid().optional(),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string().min(3).max(240),
    aliases: z.array(z.string().max(240)).default([]),
    city_id: z.string(),
    address: z.string().min(9).nullable(),
    website: url.nullable(),
    kind: z.string().max(50).default("venue"),
    capacity: z.number().int().positive().nullable().default(null),
    latitude: z.number().min(-90).max(90).nullable().default(null),
    longitude: z.number().min(-180).max(180).nullable().default(null),
    is_verified: z.boolean(),
  })
  .refine(
    (v) => !v.is_verified || (!!v.address && !!v.website),
    "Verifica domicilio y web antes de activar",
  );
export const sourceSchema = z
  .object({
    id: z.string().uuid().optional(),
    name: z.string().min(3).max(160),
    url,
    city_id: z.string().nullable().default(null),
    format: z.enum(["jsonld", "rss", "ticketmaster", "manual"]),
    enabled: z.boolean(),
    permission_note: z.string().max(2000).nullable(),
  })
  .refine(
    (v) => !v.enabled || (!!v.permission_note && v.permission_note.length > 8),
    "Documenta el acceso autorizado de la fuente",
  );
export const citySchema = z.object({
  aliases: z.array(z.string().max(160)).default([]),
  id: z.string().regex(/^[a-z0-9-]+$/),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(160),
  region: z.string().min(2).max(160),
  country_code: z.string().regex(/^[A-Z]{2}$/),
  country_name: z.string().min(2).max(100),
  time_zone: z.string().refine((v) => {
    try {
      new Intl.DateTimeFormat("es", { timeZone: v });
      return v.includes("/");
    } catch {
      return false;
    }
  }),
  priority: z.number().int().min(1).max(10).default(3),
});
