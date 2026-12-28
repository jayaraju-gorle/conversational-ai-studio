import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
export default defineTool({
  name: "list_playground_sessions", title: "List my Playground sessions",
  description: "Read a page of your saved Playground sessions, newest first; excludes Assistant conversations.",
  inputSchema: {
    limit: z.number().int().min(1).max(50).default(20).describe("Number of sessions, up to 50."),
    offset: z.number().int().min(0).max(10000).default(0).describe("Number of sessions to skip for the next page."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  handler: async ({ limit, offset }, ctx) => {
    const db = supabaseForUser(ctx);
    const { data, error } = await db.from("conversations").select("id,title,mode,compare,created_at")
      .eq("user_id", ctx.getUserId()!).order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + limit - 1).abortSignal(ctx.signal);
    if (error) throw new ToolError("Couldn't load your Playground sessions. Please try again.");
    const sessions = (data ?? []).map(({ id, title, mode, compare, created_at }) => ({ id, title, mode, compare, created_at }));
    return { content: [{ type: "text", text: JSON.stringify({ sessions, nextOffset: sessions.length === limit ? offset + sessions.length : null }) }],
      structuredContent: { sessions, nextOffset: sessions.length === limit ? offset + sessions.length : null } };
  },
});
