import { verifyBolnaBearer } from "./bolna.server";
import { loadRecentWebContext, loadRecentWhatsAppContext, normalizeCallerPhone, phoneContextToken, phoneVisitorId } from "./phone-context.server";

/** Bolna inbound caller lookup: returns only a signed reference, never private conversation text. */
export async function handlePhoneCaller(request: Request) {
  const denied = verifyBolnaBearer(request);
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  const phone = normalizeCallerPhone(params.get("contact_number") ?? undefined);
  const execution = params.get("execution_id");
  if (!phone || !execution || execution.length > 200) return Response.json({ error: "Valid caller number and execution_id required" }, { status: 400 });
  const secret = process.env["BOLNA_API_TOKEN"];
  if (!secret) return Response.json({ error: "Phone integration unavailable" }, { status: 503 });
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const visitorId = await phoneVisitorId(execution);
  try {
    const { error: linkError } = await db.from("phone_call_links").upsert({ visitor_id: visitorId, phone }, { onConflict: "visitor_id", ignoreDuplicates: true });
    if (linkError) throw new Error("Could not link phone call");
    const { data: existing, error } = await db.from("assistant_conversations").select("messages").eq("visitor_id", visitorId).maybeSingle();
    if (error) throw new Error("Could not load phone conversation");
    if (!existing) {
      const [waMessages, webMessages] = await Promise.all([
        loadRecentWhatsAppContext(db, phone),
        loadRecentWebContext(db, phone).catch(() => []),
      ]);
      const messages = [...waMessages, ...webMessages];
      const { error: saveError } = await db.from("assistant_conversations").upsert({ visitor_id: visitorId, messages: messages as never }, { onConflict: "visitor_id", ignoreDuplicates: true });
      if (saveError) throw new Error("Could not save phone context");
    }
    const token = await phoneContextToken(visitorId, secret);
    // Keep legacy mira_context_token alias alongside mirai_context_token so existing Bolna prompts stay compatible.
    return Response.json(
      { mirai_context_token: token, mira_context_token: token },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ error: "Could not prepare caller context" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}