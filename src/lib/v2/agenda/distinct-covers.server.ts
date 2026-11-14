import type { AgendaDb } from "./db.server";
import { chooseEventPhoto, type AgendaPhoto } from "./photos.server";
import type { EventCandidate } from "./parse";
export async function reserveEventPhoto(
  db: AgendaDb,
  eventKey: string,
  photo: AgendaPhoto,
  eventId: string | null = null,
) {
  const r = await db.rpc("ge_reserve_agenda_photo", {
    p_event_key: eventKey,
    p_image_url: photo.url,
    p_event_id: eventId as string,
  });
  if (r.error) throw new Error(`photo-reservation-${r.error.code}`);
  return r.data === true;
}
export async function repairRepeatedCovers(
  db: AgendaDb,
  deadline: number,
  cache: Map<string, Promise<AgendaPhoto[]>>,
) {
  const report = { checked: 0, repaired: 0, review: 0, errors: [] as string[] };
  const queue = await db.rpc("ge_agenda_cover_repair_queue", { p_limit: 4 });
  if (queue.error) {
    report.errors.push(`cover-repair-${queue.error.code}: instala la migración 0016`);
    return report;
  }
  // These three files were verified against Commons metadata: a landscape and
  // actors in the audience, all incorrectly selected for U2 through a category mention.
  // The general gallery matcher is corrected separately; repair the already-published cases.
  const mismatched = await db
    .from("ge_events")
    .select("*")
    .or(
      "image_url.like.%/Joshuatree.JPG%,image_url.like.%/Neesonandfiennes.jpg%,image_url.like.%/Neesoncropped.jpg%",
    )
    .eq("agenda_status" as never, "scheduled")
    .limit(20);
  if (mismatched.error) report.errors.push(`cover-mismatch-read-${mismatched.error.code}`);
  const extra = (mismatched.data || []).filter((row) => /^u2\s*:/i.test(row.title));
  const cooldown = extra.length
    ? await db
        .from("ge_agenda_cover_reviews")
        .select("event_id,retry_after")
        .in(
          "event_id",
          extra.map((e) => e.id),
        )
    : { data: [], error: null };
  if (cooldown.error) report.errors.push(`cover-mismatch-review-${cooldown.error.code}`);
  const pending = extra.filter(
    (e) =>
      !cooldown.data?.some((r) => r.event_id === e.id && Date.parse(r.retry_after) > Date.now()),
  );
  const rows = [
    ...new Map([...pending, ...(queue.data || [])].map((r) => [String(r.id), r])).values(),
  ].slice(0, 4);
  for (const raw of rows) {
    if (Date.now() + 15000 >= deadline) break;
    const row = raw as Record<string, unknown>,
      id = String(row.id),
      key = String(row.agenda_fingerprint || "legacy:" + id);
    report.checked++;
    try {
      const event: EventCandidate = {
        title: String(row.title),
        performers: [String(row.title).split(/\s*:\s*|\s+[-–—]\s+/)[0]],
        country: String(row.country),
        city: String(row.city),
        venue: String(row.venue),
        sourceUrl: String(row.source_url),
        startsAt: String(row.starts_at),
        startsOn: String(row.agenda_starts_on || row.starts_at).slice(0, 10),
        datePrecision: row.agenda_date_precision === "date" ? "date" : "datetime",
        visibleUntil: String(row.agenda_visible_until || row.starts_at),
        endsAt: null,
        image: null,
        imageLicense: null,
        imageCredit: null,
        ticketUrl: null,
        category: String(row.category || "evento"),
        status: "scheduled",
      };
      const photo = await chooseEventPhoto(db, event, deadline, cache, (p) =>
        reserveEventPhoto(db, key, p, id),
      );
      if (!photo) throw new Error("no-distinct-verified-photo");
      const updated = await db
        .from("ge_events")
        .update({
          image_url: photo.url,
          agenda_image_credit: photo.credit,
          agenda_image_license: photo.license,
          agenda_image_source: photo.source,
          agenda_image_caption: photo.caption,
        } as never)
        .eq("id", id)
        .eq("image_url", String(row.image_url))
        .select("id")
        .maybeSingle();
      if (updated.error) throw new Error(`cover-update-${updated.error.code}`);
      if (updated.data) {
        report.repaired++;
        const clear = await db.from("ge_agenda_cover_reviews").delete().eq("event_id", id);
        if (clear.error) throw new Error(`cover-review-clear-${clear.error.code}`);
      }
    } catch (error) {
      report.review++;
      const reason = error instanceof Error ? error.message : "cover-source-error";
      report.errors.push(`${String(row.title)}: ${reason}`);
      const saved = await db.from("ge_agenda_cover_reviews").upsert(
        {
          event_id: id,
          reason,
          retry_after: new Date(
            Date.now() + (reason === "no-distinct-verified-photo" ? 6 * 3600000 : 30 * 60000),
          ).toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "event_id" },
      );
      if (saved.error) report.errors.push(`cover-review-${saved.error.code}`);
    }
  }
  return report;
}
