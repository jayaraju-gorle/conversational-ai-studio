import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToolContext } from "@lovable.dev/mcp-js";
const mocks = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: mocks.createClient }));
import { supabaseForUser } from "./supabase";
import listSessions from "./tools/list-sessions";
import getSession from "./tools/get-session";
import { modelCatalog } from "./catalog";

const caller = () => new ToolContext({
  type: "oauth", principal: { claims: { sub: "owner-1", client_id: "client-1" }, issuer: "https://issuer.invalid", resource: "authenticated", acceptedAudiences: ["authenticated"], scopes: [], sub: "owner-1", clientId: "client-1" },
  bearer: { token: "test-only-not-a-real-token" },
});
function query(data: unknown, error: unknown = null) {
  const result = { data, error };
  const chain = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(), abortSignal: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue(result),
    then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
  };
  return chain;
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SUPABASE_URL", "https://cloud.invalid");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
});
describe("Protected MCP reads", () => {
  it("refuses database construction without verified identity", () => {
    expect(() => supabaseForUser(new ToolContext(undefined))).toThrow("verified OAuth");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it("passes only the verified caller's bearer to the RLS client", () => {
    supabaseForUser(caller());
    expect(mocks.createClient).toHaveBeenCalledWith("https://cloud.invalid", "sb_publishable_test", {
      global: { headers: { Authorization: "Bearer test-only-not-a-real-token" } }, auth: { persistSession: false, autoRefreshToken: false },
    });
  });
  it("lists bounded own sessions with deterministic pagination", async () => {
    const q = query([{ id: "session-1", title: "Sample", mode: "text", compare: true, created_at: "2026-12-28" }]);
    const from = vi.fn().mockReturnValue(q); mocks.createClient.mockReturnValue({ from });
    const result = await listSessions.handler({ limit: 1, offset: 3 }, caller());
    expect(from).toHaveBeenCalledWith("conversations");
    expect(q.eq).toHaveBeenCalledWith("user_id", "owner-1");
    expect(q.range).toHaveBeenCalledWith(3, 3);
    expect(result.structuredContent).toMatchObject({ nextOffset: 4 });
    expect(JSON.stringify(result)).not.toContain("test-only-not-a-real-token");
  });
  it("does not read turns for another user's inaccessible session", async () => {
    const q = query(null); const from = vi.fn().mockReturnValue(q); mocks.createClient.mockReturnValue({ from });
    await expect(getSession.handler({ session_id: "5c690c65-1fca-4c0d-944e-63530a9bf2f1", offset: 0 }, caller())).rejects.toThrow("not accessible");
    expect(from.mock.calls).toEqual([["conversations"]]);
    expect(q.eq).toHaveBeenCalledWith("user_id", "owner-1");
  });
  it("reads only a bounded own transcript and recorded metrics", async () => {
    const session = query({ id: "session-1", title: "Sample", mode: "text", compare: true, created_at: "today" });
    const turns = query([{ id: "turn-1", agent: "A", user_text: "Hello", assistant_text: "Hi", metrics: { v2vMs: 710 }, created_at: "today" }]);
    const from = vi.fn().mockReturnValueOnce(session).mockReturnValueOnce(turns); mocks.createClient.mockReturnValue({ from });
    const result = await getSession.handler({ session_id: "5c690c65-1fca-4c0d-944e-63530a9bf2f1", offset: 5 }, caller());
    expect(turns.eq).toHaveBeenCalledWith("user_id", "owner-1"); expect(turns.range).toHaveBeenCalledWith(5, 54);
    expect(result.structuredContent).toMatchObject({ turns: [{ metrics: { v2vMs: 710 } }] });
    expect(from.mock.calls).toEqual([["conversations"], ["turns"]]);
  });
  it("propagates failed reads instead of reporting an empty success", async () => {
    mocks.createClient.mockReturnValue({ from: () => query(null, { message: "private provider error" }) });
    await expect(listSessions.handler({ limit: 20, offset: 0 }, caller())).rejects.toThrow("Couldn't load");
  });
  it("rejects invalid pagination and session IDs", () => {
    if (!listSessions.inputSchema || !getSession.inputSchema) throw new Error("Tool input schemas are required.");
    expect(listSessions.inputSchema.limit.safeParse(51).success).toBe(false);
    expect(listSessions.inputSchema.offset.safeParse(-1).success).toBe(false);
    expect(getSession.inputSchema.session_id.safeParse("not-an-id").success).toBe(false);
  });
  it("returns only catalog prices and provider attribution, never credential names", () => {
    const result = modelCatalog();
    expect(result.llm.some(m => m.provider === "anthropic")).toBe(true);
    expect(JSON.stringify(result)).not.toMatch(/API_KEY|connection|lovable/);
  });
});