import { withMcpReadRecovery } from "@/lib/mcp/read-recovery";
// Owned route: authenticated MCP with bounded recovery for read-only requests.
// To take ownership, delete this banner line; the plugin then leaves the file alone.
// route: /mcp
// emitted to: src/routes/mcp.ts

import { createFileRoute } from "@tanstack/react-router";

import { createTanStackMcpHandler } from "@lovable.dev/mcp-js/stacks/tanstack";

import mcp from "../lib/mcp/index";

export const Route = createFileRoute("/mcp")({
  server: {
    handlers: {
      ANY: withMcpReadRecovery(
        createTanStackMcpHandler(mcp, {
          resourcePath: "/mcp",
          metadataPath: "/.well-known/oauth-protected-resource",
          trustForwardedHost: true,
        }),
        "protocol",
      ),
    },
  },
});
