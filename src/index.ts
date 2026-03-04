#!/usr/bin/env node
/**
 * Dovetail MCP Server
 *
 * Exposes Dovetail research data to Claude Desktop via the Model Context Protocol.
 * Communicates over stdio. All logs go to stderr; stdout is reserved for MCP protocol.
 *
 * Required environment variable:
 *   DOVETAIL_API_TOKEN — Personal API token from Dovetail Settings → Account
 */

import { config as loadEnv } from "dotenv";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

// Load .env file if present (ignored in production where env vars are set directly)
loadEnv();

import { getApiToken } from "./auth/token.js";
import { DovetailClient } from "./dovetailClient/client.js";
import { DovetailApiError } from "./dovetailClient/client.js";
import { Cache } from "./cache/cache.js";
import { logger } from "./logger.js";

import { listProjectsSchema, listProjects } from "./tools/listProjects.js";
import { getProjectSchema, getProject } from "./tools/getProject.js";
import { searchSchema, search } from "./tools/search.js";
import { getItemSchema, getItem } from "./tools/getItem.js";
import { listTagsSchema, listTags } from "./tools/listTags.js";
import { getHighlightsSchema, getHighlights } from "./tools/getHighlights.js";
import { exportSummarySchema, exportSummary } from "./tools/exportSummary.js";

// ── Bootstrap ──────────────────────────────────────────────────────────────────

let token: string;
try {
  token = getApiToken();
} catch (err) {
  logger.error("Startup failed: missing API token", { error: String(err) });
  process.exit(1);
}

const client = new DovetailClient(token);
const cache = new Cache(60_000); // 1-minute TTL

// Prune stale cache entries every 5 minutes
setInterval(() => cache.prune(), 5 * 60_000).unref();

// ── MCP Server ─────────────────────────────────────────────────────────────────

const server = new McpServer({
  name: "mcp-dovetail",
  version: "0.1.0",
});

// Helper: wrap tool handlers with error normalization and caching
function toolHandler<T extends Record<string, unknown>>(
  name: string,
  handler: (input: T) => Promise<unknown>,
  cacheKey?: (input: T) => string
) {
  return async (input: T) => {
    const key = cacheKey?.(input);
    if (key) {
      const cached = cache.get(key);
      if (cached) {
        logger.debug(`Cache hit for tool ${name}`, { key });
        return { content: [{ type: "text" as const, text: JSON.stringify(cached, null, 2) }] };
      }
    }

    try {
      const result = await handler(input);
      if (key) cache.set(key, result);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      if (err instanceof DovetailApiError) {
        logger.error(`Tool ${name} failed`, { status: err.status, message: err.message });
        return {
          content: [{ type: "text" as const, text: `Error (${err.status}): ${err.message}` }],
          isError: true,
        };
      }
      logger.error(`Tool ${name} unexpected error`, { error: String(err) });
      return {
        content: [{ type: "text" as const, text: `Unexpected error: ${String(err)}` }],
        isError: true,
      };
    }
  };
}

// ── Tool Registrations ─────────────────────────────────────────────────────────

server.tool(
  "dovetail_list_projects",
  "List all Dovetail projects accessible to the authenticated user. Supports pagination and folder filtering.",
  listProjectsSchema.shape,
  toolHandler(
    "dovetail.listProjects",
    (input) => listProjects(client, input),
    (input) => `listProjects:${input.cursor ?? ""}:${input.folderId ?? ""}:${input.limit ?? 20}`
  )
);

server.tool(
  "dovetail_get_project",
  "Get details for a specific Dovetail project by ID. Optionally includes its insights.",
  getProjectSchema.shape,
  toolHandler(
    "dovetail.getProject",
    (input) => getProject(client, input),
    (input) => `getProject:${input.projectId}:${input.includeInsights ?? false}`
  )
);

server.tool(
  "dovetail_search",
  "Search across Dovetail insights, highlights, and notes using a text query. Supports filtering by project and tags.",
  searchSchema.shape,
  toolHandler(
    "dovetail.search",
    (input) => search(client, input)
    // Search results not cached — queries are dynamic
  )
);

server.tool(
  "dovetail_get_item",
  "Retrieve a single Dovetail item (insight, note, or highlight) by ID.",
  getItemSchema.shape,
  toolHandler(
    "dovetail.getItem",
    (input) => getItem(client, input),
    (input) => `getItem:${input.itemId}`
  )
);

server.tool(
  "dovetail_list_tags",
  "List all tags in the Dovetail workspace, with highlight counts and descriptions.",
  listTagsSchema.shape,
  toolHandler(
    "dovetail.listTags",
    (input) => listTags(client, input),
    (input) => `listTags:${input.cursor ?? ""}:${input.limit ?? 50}`
  )
);

server.tool(
  "dovetail_get_highlights",
  "Retrieve highlights from Dovetail, optionally filtered by project or note.",
  getHighlightsSchema.shape,
  toolHandler(
    "dovetail.getHighlights",
    (input) => getHighlights(client, input),
    (input) => `getHighlights:${input.projectId ?? ""}:${input.noteId ?? ""}:${input.cursor ?? ""}:${input.limit ?? 20}`
  )
);

server.tool(
  "dovetail_export_summary",
  "Export a full summary of a Dovetail project including its insights, highlights, and tag statistics.",
  exportSummarySchema.shape,
  toolHandler(
    "dovetail.exportSummary",
    (input) => exportSummary(client, input),
    (input) => `exportSummary:${input.projectId}`
  )
);

// ── Start ──────────────────────────────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info("Dovetail MCP server started", { version: "0.1.0" });
}

main().catch((err) => {
  logger.error("Fatal server error", { error: String(err) });
  process.exit(1);
});
