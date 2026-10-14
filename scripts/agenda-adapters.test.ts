import { describe, expect, test } from "bun:test";
import { spanishDate, weekdayDate } from "../src/lib/agenda/html-adapters";

describe("agenda HTML adapters", () => {
  test("year-less date is accepted only when the printed weekday matches", () => {
    const now = new Date("2026-10-14T00:00:00Z");
    expect(weekdayDate("Miércoles 14 Octubre 21:00 hrs", now)).toBe("2026-10-14T21:00");
    expect(weekdayDate("Jueves 14 Octubre 21:00 hrs", now)).toBeNull();
  });
  test("abbreviated Spanish dates keep the printed time", () => {
    expect(spanishDate("15 oct 2026 21:00 h")).toBe("2026-10-15T21:00");
  });
});
