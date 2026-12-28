import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
export default defineTool({
  name: "get_playground_session", title: "Read my session transcript and metrics",
  description: "Read your saved Playground session and a bounded page of its turns, including recorded latency and estimated cost metrics.",
  inputSchema: {
    session_id: z.string().uuid().describe("A session ID returned by list_playground_sessions."),
    offset: z.number().int().min(0).max(10000).default(0).describe("Number of turns to skip; pages contain up to 50 turns."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  handler: async ({ session_id, offset }, ctx) => {
    const db = supabaseForUser(ctx);
    const { data: session, error } = await db.from("conversations").select("id,title,mode,compare,created_at")
      .eq("id", session_id).eq("user_id", ctx.getUserId()!).abortSignal(ctx.signal).maybeSingle();
    if (error) throw new ToolError("Couldn't read this session. Please try again.");
    if (!session) throw new ToolError("Session not found or not accessible to your account.");
    const { data, error: turnError } = await db.from("turns").select("id,agent,user_text,assistant_text,metrics,created_at")
      .eq("conversation_id", session_id).eq("user_id", ctx.getUserId()!).order("created_at").order("id").range(offset, offset + 49).abortSignal(ctx.signal);
    if (turnError) throw new ToolError("Couldn't read the session's turns. Please try again.");
    const turns = (data ?? []).map(({ id, agent, user_text, assistant_text, metrics, created_at }) => ({ id, agent, user_text, assistant_text, metrics, created_at }));
    const result = { session: { ...session }, turns, nextOffset: turns.length === 50 ? offset + turns.length : null };
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  },
});
