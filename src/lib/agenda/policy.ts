import { z } from "zod";
import { openPhotoLicense } from "../editorial/photo-policy";
import { publicHttpsUrl } from "../editorial/policy";
import { EVENT_TYPES } from "./types";

const https = z.string().max(2000).refine(publicHttpsUrl, "URL pública HTTPS obligatoria");
const nullableUrl = https.nullable().default(null);
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(v);
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, "Fecha inválida");
const zone = z.string().refine((v) => {
  try {
    new Intl.DateTimeFormat("es", { timeZone: v });
    return v.includes("/");
  } catch {
    return false;
  }
}, "Zona IANA inválida");
const status = z.enum(["confirmed", "rescheduled", "postponed", "cancelled", "finished"]);
export const occurrenceSchema = z
  .object({
    source_key: z.string().trim().min(2).max(500),
    local_date: date,
    local_time: z
      .string()
      .regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/)
      .nullable()
      .default(null),
    time_zone: zone,
    start_at: z.string().datetime({ offset: true }).nullable().default(null),
    end_at: z.string().datetime({ offset: true }).nullable().default(null),
    status: status.default("confirmed"),
    artists: z.array(z.string().max(160)).max(100).default([]),
    price_min: z.number().nonnegative().nullable().default(null),
    price_max: z.number().nonnegative().nullable().default(null),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .nullable()
      .default(null),
    fees_included: z.boolean().nullable().default(null),
    ticket_url: nullableUrl,
    seller: z.string().max(120).nullable().default(null),
    sales_status: z
      .enum(["unknown", "upcoming", "available", "sold_out", "closed"])
      .default("unknown"),
    source_url: https,
    verified_at: z.string().datetime({ offset: true }),
  })
  .superRefine((v, ctx) => {
    if (v.price_min !== null && v.price_max !== null && v.price_max < v.price_min)
      ctx.addIssue({ code: "custom", message: "Rango de precios inválido" });
    if ((v.price_min !== null || v.price_max !== null) && !v.currency)
      ctx.addIssue({ code: "custom", message: "Moneda obligatoria" });
    if (
      v.start_at &&
      zone.safeParse(v.time_zone).success &&
      Number.isFinite(Date.parse(v.start_at))
    ) {
      if (!v.local_time)
        ctx.addIssue({ code: "custom", message: "No inventar hora para una fecha sin horario" });
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: v.time_zone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).formatToParts(new Date(v.start_at));
      const val = (p: string) => parts.find((a) => a.type === p)?.value;
      if (
        `${val("year")}-${val("month")}-${val("day")}` !== v.local_date ||
        `${val("hour")}:${val("minute")}` !== v.local_time?.slice(0, 5)
      )
        ctx.addIssue({ code: "custom", message: "Instante UTC y fecha/hora local no coinciden" });
    }
    if (v.end_at && (!v.start_at || new Date(v.end_at) < new Date(v.start_at)))
      ctx.addIssue({ code: "custom", message: "Fin anterior al inicio" });
  });
export const eventSchema = z
  .object({
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(160),
    identity_key: z.string().trim().min(8).max(500),
    source_id: z.string().uuid().nullable().default(null),
    venue_id: z.string().uuid(),
    name: z.string().trim().min(3).max(240),
    artists: z.array(z.string().max(160)).max(100).default([]),
    genres: z.array(z.string().max(80)).max(30).default([]),
    category: z.enum(EVENT_TYPES),
    description: z.string().max(20000).default(""),
    series_name: z.string().max(240).nullable().default(null),
    season_start: date.nullable().default(null),
    season_end: date.nullable().default(null),
    status: status.default("confirmed"),
    is_published: z.boolean().default(false),
    source_url: https,
    verified_at: z.string().datetime({ offset: true }),
    image_url: nullableUrl,
    image_alt: z.string().max(200).nullable().default(null),
    image_credit: z.string().max(500).nullable().default(null),
    image_license: z.string().max(120).nullable().default(null),
    image_license_url: nullableUrl,
    image_source_url: nullableUrl,
    image_permission: z.string().max(2000).nullable().default(null),
    related_article_ids: z.array(z.string().uuid()).max(20).default([]),
  })
  .superRefine((v, ctx) => {
    if (v.is_published && v.description.trim().length < 80)
      ctx.addIssue({ code: "custom", message: "Descripción editorial incompleta" });
    if (
      v.image_url &&
      (!v.image_alt || v.image_alt.length < 4 || !v.image_permission || !v.image_source_url)
    )
      ctx.addIssue({ code: "custom", message: "Faltan permisos y procedencia de imagen" });
    if (
      v.image_url &&
      /^CC BY/i.test(v.image_license ?? "") &&
      (!v.image_credit || !v.image_license_url)
    )
      ctx.addIssue({ code: "custom", message: "La licencia exige crédito y enlace de licencia" });
    if (
      v.image_url &&
      v.image_license &&
      /^(CC BY|CC0|Public domain)/i.test(v.image_license) &&
      !openPhotoLicense(
        v.image_license,
        (v.image_license_url ?? "").replace(/\/deed\.[a-z-]+$/, "/"),
      )
    )
      ctx.addIssue({ code: "custom", message: "La licencia no coincide con su URL oficial" });
    if (v.season_start && v.season_end && v.season_end < v.season_start)
      ctx.addIssue({ code: "custom", message: "Temporada inválida" });
  });
export const bundleSchema = z
  .object({ event: eventSchema, occurrences: z.array(occurrenceSchema).min(1).max(366) })
  .superRefine((v, ctx) => {
    const keys = v.occurrences.map((x) => x.source_key);
    if (new Set(keys).size !== keys.length)
      ctx.addIssue({ code: "custom", message: "Funciones duplicadas" });
    if (
      v.event.is_published &&
      v.occurrences.some((o) => o.status !== v.event.status) &&
      v.event.status !== "confirmed"
    )
      ctx.addIssue({ code: "custom", message: "Confirmar estado de cada función" });
  });
export type AgendaInput = z.infer<typeof bundleSchema>;
export function normalizeIdentity(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
export function localToday(zoneName: string, now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zoneName,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function nextCheckDelay(daysAway: number) {
  return daysAway <= 7 ? 12 : daysAway <= 90 ? 24 : 168;
}
export function agendaDateWindow(
  kind: "weekend" | "7" | "30",
  zoneName = "America/Bogota",
  now = new Date(),
) {
  const today = localToday(zoneName, now);
  const day = new Date(`${today}T12:00:00Z`);
  if (kind === "weekend") {
    const weekday = day.getUTCDay();
    if (weekday !== 0 && weekday !== 6) day.setUTCDate(day.getUTCDate() + (6 - weekday));
    const from = day.toISOString().slice(0, 10);
    const end = new Date(day);
    if (weekday !== 0) end.setUTCDate(end.getUTCDate() + 1);
    return { from, to: end.toISOString().slice(0, 10) };
  }
  return {
    from: today,
    to: new Date(day.getTime() + (Number(kind) - 1) * 86400000).toISOString().slice(0, 10),
  };
}
