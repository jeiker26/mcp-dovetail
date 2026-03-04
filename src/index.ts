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
import { DovetailClient, DovetailApiError } from "./dovetailClient/client.js";
import { Cache } from "./cache/cache.js";
import { logger } from "./logger.js";

import { listProjectsSchema, listProjects } from "./tools/listProjects.js";
import { getProjectSchema, getProject } from "./tools/getProject.js";
import { searchSchema, search } from "./tools/search.js";
import { getItemSchema, getItem } from "./tools/getItem.js";
import { listTagsSchema, listTags } from "./tools/listTags.js";
import { getHighlightsSchema, getHighlights } from "./tools/getHighlights.js";
import { exportSummarySchema, exportSummary } from "./tools/exportSummary.js";
import { listDataSchema, listData } from "./tools/listData.js";
import { getDataSchema, getData } from "./tools/getData.js";
import { getInsightContentSchema, getInsightContent } from "./tools/getInsightContent.js";
import { getDataContentSchema, getDataContent } from "./tools/getDataContent.js";
import { listPersonalInsightsSchema, listPersonalInsights } from "./tools/listPersonalInsights.js";

// ── Bootstrap ──────────────────────────────────────────────────────────────────

let token: string;
try {
  token = getApiToken();
} catch (err) {
  logger.error("Startup failed: missing API token", { error: String(err) });
  process.exit(1);
}

const client = new DovetailClient(token);
const cache = new Cache(60_000);

setInterval(() => cache.prune(), 5 * 60_000).unref();

// ── MCP Server ─────────────────────────────────────────────────────────────────

const server = new McpServer({
  name: "mcp-dovetail",
  version: "0.2.0",
});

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
  "List all Dovetail projects. Supports pagination, title filtering, and sorting.",
  listProjectsSchema.shape,
  toolHandler(
    "dovetail.listProjects",
    (input) => listProjects(client, input),
    (input) => `listProjects:${JSON.stringify(input)}`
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
  "Search across Dovetail insights and data items using a text query. Supports filtering by project and tags.",
  searchSchema.shape,
  toolHandler("dovetail.search", (input) => search(client, input))
);

server.tool(
  "dovetail_get_item",
  "Retrieve a single Dovetail item (insight, data, or note) by ID.",
  getItemSchema.shape,
  toolHandler(
    "dovetail.getItem",
    (input) => getItem(client, input),
    (input) => `getItem:${input.itemId}`
  )
);

server.tool(
  "dovetail_list_tags",
  "List all tags in the Dovetail workspace with highlight counts and descriptions.",
  listTagsSchema.shape,
  toolHandler(
    "dovetail.listTags",
    (input) => listTags(client, input),
    (input) => `listTags:${JSON.stringify(input)}`
  )
);

server.tool(
  "dovetail_get_highlights",
  "Retrieve highlights from Dovetail, optionally filtered by project or note.",
  getHighlightsSchema.shape,
  toolHandler(
    "dovetail.getHighlights",
    (input) => getHighlights(client, input),
    (input) => `getHighlights:${JSON.stringify(input)}`
  )
);

server.tool(
  "dovetail_export_summary",
  "Export a full summary of a Dovetail project including insights, data, highlights, and tag statistics.",
  exportSummarySchema.shape,
  toolHandler(
    "dovetail.exportSummary",
    (input) => exportSummary(client, input),
    (input) => `exportSummary:${input.projectId}`
  )
);

server.tool(
  "dovetail_list_data",
  "List Dovetail data items (notes and transcripts). Supports pagination, filtering by project/date/title, and sorting.",
  listDataSchema.shape,
  toolHandler(
    "dovetail.listData",
    (input) => listData(client, input),
    (input) => `listData:${JSON.stringify(input)}`
  )
);

server.tool(
  "dovetail_get_data",
  "Get a specific Dovetail data item (note or transcript) by ID.",
  getDataSchema.shape,
  toolHandler(
    "dovetail.getData",
    (input) => getData(client, input),
    (input) => `getData:${input.dataId}`
  )
);

server.tool(
  "dovetail_get_insight_content",
  "Get the full content of a Dovetail insight in markdown format, ready for Claude to read.",
  getInsightContentSchema.shape,
  toolHandler(
    "dovetail.getInsightContent",
    (input) => getInsightContent(client, input),
    (input) => `insightContent:${input.insightId}`
  )
);

server.tool(
  "dovetail_get_data_content",
  "Get the full content of a Dovetail data item (note or transcript) in markdown format, ready for Claude to read.",
  getDataContentSchema.shape,
  toolHandler(
    "dovetail.getDataContent",
    (input) => getDataContent(client, input),
    (input) => `dataContent:${input.dataId}`
  )
);

server.tool(
  "dovetail_list_personal_insights",
  "List insights scoped to a specific Dovetail user's projects. Supports pagination, filtering, and sorting.",
  listPersonalInsightsSchema.shape,
  toolHandler(
    "dovetail.listPersonalInsights",
    (input) => listPersonalInsights(client, input),
    (input) => `personalInsights:${input.userId}:${JSON.stringify({ page: input.page, filter: input.filter })}`
  )
);

// ── Start ──────────────────────────────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info("Dovetail MCP server started", { version: "0.2.0" });
}

main().catch((err) => {
  logger.error("Fatal server error", { error: String(err) });
  process.exit(1);
});
