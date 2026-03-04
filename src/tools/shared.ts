/**
 * Shared Zod schemas reused across multiple MCP tools.
 * Mirrors the filter/pagination/sort conventions of the official Dovetail MCP server.
 */

import { z } from "zod";

// ── Date format ────────────────────────────────────────────────────────────────

export const dateFormatSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d{6})?(Z|[+-]\d{4})?)?$/,
    "Date must be in format: YYYY-MM-DD or YYYY-MM-DDTHH:MM:SS[.ssssss][Z|+0000]"
  );

// ── Pagination ─────────────────────────────────────────────────────────────────

export const pageSchema = z
  .object({
    start_cursor: z.string().optional().describe("Cursor from a previous response to fetch the next page"),
    limit: z.number().int().min(1).max(100).optional().describe("Items per page (1-100, default 20)"),
  })
  .optional()
  .describe("Pagination parameters");

// ── Filters ────────────────────────────────────────────────────────────────────

export const createdAtFilterSchema = z
  .object({
    gt: dateFormatSchema.optional().describe("Created after this date (exclusive)"),
    gte: dateFormatSchema.optional().describe("Created on or after this date"),
    lt: dateFormatSchema.optional().describe("Created before this date (exclusive)"),
    lte: dateFormatSchema.optional().describe("Created on or before this date"),
  })
  .optional()
  .describe("Date range filter for created_at");

export const titleFilterSchema = z
  .object({
    contains: z.string().optional().describe("Substring match on title"),
    equal_to: z.string().optional().describe("Exact match on title"),
  })
  .optional()
  .describe("Title filter parameters");

export const projectIdFilterSchema = z
  .union([
    z.string().describe("Single project ID"),
    z.array(z.string()).describe("Array of project IDs"),
  ])
  .optional()
  .describe("Project ID or array of project IDs to filter by");

// ── Sort ───────────────────────────────────────────────────────────────────────

export const sortSchema = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .describe("Sort order: 'property:direction' or array of such strings, e.g. 'created_at:desc'");
