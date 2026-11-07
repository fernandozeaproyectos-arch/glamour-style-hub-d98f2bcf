import { expect, test } from "bun:test";
import { modelSubmissionError } from "../src/lib/v2/talent/submission-errors";
test("missing database columns are distinguished from failed uploads without returning private backend details", () => {
  expect(modelSubmissionError("save", "42703").code).toBe("MODEL_SCHEMA");
  expect(modelSubmissionError("schema", "PGRST204").code).toBe("MODEL_SCHEMA");
  expect(modelSubmissionError("upload", "413").code).toBe("MODEL_UPLOAD");
  expect(modelSubmissionError("save", "42501").code).toBe("MODEL_DATABASE");
});
