import { z } from "zod";
import { publicHttpsUrl, sameSourceOrigin } from "../policy";
import { REGISTERED_SOURCES, type RegisteredSource } from "./official-sources";

const url = z.string().max(2000).refine(publicHttpsUrl);
const sourceSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    rss: url,
    category: z.enum([
      "certamenes",
      "moda",
      "belleza",
      "celebridades",
      "glamour",
      "turismo",
      "gastronomia",
    ]),
    type: z.enum(["official", "authorized", "recognized"]),
    agreement: z.string().trim().min(5).optional(),
    fullTextPermission: z.string().trim().min(5).optional(),
    imagePermission: z.string().trim().min(5).optional(),
    fullContent: z.boolean().optional(),
    eventPages: z.array(url).max(12).optional(),
    eventOnly: z.boolean().optional(),
    discoverEvents: z.boolean().optional(),
  })
  .refine((s) => s.type !== "authorized" || !!s.agreement, "Convenio obligatorio")
  .refine((s) => !s.eventOnly || !!s.eventPages?.length, "Faltan páginas de eventos")
  .refine(
    (s) => s.eventPages?.every((page) => sameSourceOrigin(page, s.rss)) ?? true,
    "Páginas fuera del dominio oficial",
  );

export function registeredSources(
  config = process.env.EDITORIAL_OFFICIAL_SOURCES,
): RegisteredSource[] {
  const additional = config ? z.array(sourceSchema).max(20).parse(JSON.parse(config)) : [];
  return [...REGISTERED_SOURCES, ...additional].filter(
    (s, index, all) => all.findIndex((other) => other.rss === s.rss) === index,
  );
}
