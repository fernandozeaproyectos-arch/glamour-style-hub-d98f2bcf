import { beforeEach, expect, mock, test } from "bun:test";
let error: { code: string } | null = null;
const db = { from: () => ({ select: () => ({ limit: async () => ({ data: [], error }) }) }) };
mock.module("../src/lib/v2/db.server", () => ({ dbWrite: async () => db }));
const { officialAgendaInstalled } = await import("../src/lib/v2/agenda/db.server");
beforeEach(() => {
  error = null;
});
test("an installed but empty source table is installed, not a reason to fall back", async () => {
  expect(await officialAgendaInstalled()).toBe(true);
});
test("only missing tables preserve the previous RSS agenda during activation", async () => {
  error = { code: "PGRST205" };
  expect(await officialAgendaInstalled()).toBe(false);
});
test("permission failures cannot enable a fallback that bypasses the installed controls", async () => {
  error = { code: "42501" };
  await expect(officialAgendaInstalled()).rejects.toThrow("42501");
});
