import { z } from "zod";

const label = z
  .string()
  .trim()
  .min(2)
  .max(200)
  .refine((v) => !/[<>]/.test(v) && ![...v].some((char) => char.charCodeAt(0) < 32));
export const editorialCoverSchema = z
  .object({
    title: label,
    city: label,
    venue: label,
    date: z
      .string()
      .max(40)
      .regex(/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/),
  })
  .strict();
export type EditorialCover = z.infer<typeof editorialCoverSchema>;
export const OWN_COVER_PERMISSION =
  "Glamour & Estilo: ilustración editorial propia generada con tipografía SIL OFL; sin fotografías de terceros";
export function editorialCoverUrl(data: EditorialCover): string {
  const payload = JSON.stringify(editorialCoverSchema.parse(data));
  return `https://glamouryestilo.com/api/public/editorial-cover?${new URLSearchParams({ v: "1", data: payload })}`;
}
export function isEditorialCover(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (
      parsed.origin !== "https://glamouryestilo.com" ||
      parsed.pathname !== "/api/public/editorial-cover" ||
      parsed.searchParams.get("v") !== "1"
    )
      return false;
    const data = parsed.searchParams.get("data");
    return (
      !!data && data.length <= 1200 && editorialCoverSchema.safeParse(JSON.parse(data)).success
    );
  } catch {
    return false;
  }
}
