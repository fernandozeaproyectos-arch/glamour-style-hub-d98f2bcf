import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "./news-utils";
import { parseNewsImport, MAX_IMPORT_BYTES } from "./news-import";

export const importNewsDrafts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) =>
    z
      .object({ json: z.string().max(MAX_IMPORT_BYTES) })
      .strict()
      .parse(value),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const batch = parseNewsImport(data.json);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { saveImportDrafts } = await import("./news-import.server");
    const results = await saveImportDrafts(db, batch);
    return { batch_id: batch.batch_id, results };
  });
