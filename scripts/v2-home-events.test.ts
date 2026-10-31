import { expect, mock, test } from "bun:test";
const events = [
  {
    id: "pr",
    slug: "puerto-rico",
    title: "Evento en Puerto Rico",
    country: "PR",
    starts_at: "2026-11-05T00:00:00Z",
    image_url: "https://example.org/puerto-rico.jpg",
  },
  {
    id: "us",
    slug: "las-vegas",
    title: "Evento en Las Vegas",
    country: "US",
    starts_at: "2026-11-11T00:00:00Z",
    image_url: "https://example.org/las-vegas.jpg",
  },
];
const filters: Array<[string, unknown]> = [];
const db = {
  from: (table: string) => {
    let single = false;
    const q = {
      select: () => q,
      order: () => q,
      limit: () => q,
      range: () => q,
      lte: () => q,
      or: (value: string) => {
        if (table === "ge_events") filters.push(["visibility", value]);
        return q;
      },
      gte: (column: string, value: unknown) => {
        if (table === "ge_events") filters.push([column, value]);
        return q;
      },
      eq: (column: string, value: unknown) => {
        if (table === "ge_events") filters.push([column, value]);
        return q;
      },
      maybeSingle: () => {
        single = true;
        return q;
      },
      then: (resolve: (x: unknown) => unknown) =>
        Promise.resolve(
          resolve({ data: single ? null : table === "ge_events" ? events : [], error: null }),
        ),
    };
    return q;
  },
};
mock.module("../src/lib/v2/db.server", () => ({ dbRead: () => db, dbWrite: async () => db }));
mock.module("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = { inputValidator: () => builder, handler: (fn: () => unknown) => fn };
    return builder;
  },
}));
const { getHomeData } = await import("../src/lib/v2/public.functions");

test("home includes upcoming international events and their original covers when Mexico has none", async () => {
  const data = await getHomeData();
  expect(data.events).toHaveLength(2);
  expect(data.events.map((e) => e.country)).toEqual(["PR", "US"]);
  expect(data.events.map((e) => e.image_url)).toEqual(events.map((e) => e.image_url));
  expect(filters.some(([key]) => key === "country")).toBe(false);
  expect(
    filters.some(
      ([key, value]) => key === "visibility" && String(value).includes("agenda_visible_until.gte."),
    ),
  ).toBe(true);
});
