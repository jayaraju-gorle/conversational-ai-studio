import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchPlaygroundSessions } from "@/lib/playground-sessions";
import { useCurrency } from "@/hooks/use-currency";
import { useTimezone } from "@/hooks/use-timezone";
import { TIMEZONES } from "@/lib/timezone";
import { LoadingIndicator } from "@/components/LoadingIndicator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useWebMCP } from "use-webmcp-tool";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";

type StoredTurnMetrics = { v2vMs?: number; cost?: { total?: number } } | null | undefined;

export function SessionHistory() {
  const { fmt: formatUsd } = useCurrency();
  const { format, zone, setZone, saving } = useTimezone();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["playground-sessions"],
    queryFn: fetchPlaygroundSessions,
  });

  useWebMCP({
    name: "read_visible_session_history",
    description: "Read the saved sessions shown in the current Playground Session History view.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: () => runWebMCPTool("read_visible_session_history", () => {
      if (isLoading) return "Session History is still loading.";
      if (isError) throw new Error("Session History could not be loaded.");
      if (!data?.length) return "No sessions yet.";
      return data.map(c => `${c.id}: ${c.title} — ${c.mode}${c.compare ? ", compare" : ""} — ${format(c.created_at)}`).join("\n");
    }),
  });

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-8" aria-labelledby="session-history-title">
      <h1 id="session-history-title" className="text-2xl font-semibold">Session History</h1>
      <div className="mt-4 space-y-1">
        <span className="text-xs text-muted-foreground">Timestamps in</span>
        <Select value={zone} onValueChange={v => void setZone(v)} disabled={saving}>
          <SelectTrigger aria-label="Session history timezone" className="w-full sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent>{TIMEZONES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {/* Mobile stacked session cards */}
      <div className="mt-6 space-y-3 md:hidden">
        {isLoading && <div className="rounded-lg border border-border px-3 py-6 text-center"><LoadingIndicator label="Loading sessions…" /></div>}
        {isError && <div className="rounded-lg border border-border px-3 py-6 text-center text-sm text-destructive">Couldn't load sessions. Please try again.</div>}
        {data?.length === 0 && <div className="rounded-lg border border-border px-3 py-6 text-center text-sm text-muted-foreground">No sessions yet.</div>}
        {data?.map(c => {
          const metrics = (c.turns as { metrics: StoredTurnMetrics }[]).map(t => t.metrics);
          const latencies = metrics.map(m => m?.v2vMs).filter((v): v is number => typeof v === "number");
          const average = latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null;
          const cost = metrics.reduce((sum, m) => sum + (m?.cost?.total ?? 0), 0);
          return (
            <Link
              key={c.id}
              to="/history/$id"
              params={{ id: c.id }}
              className="block space-y-2 rounded-xl border border-border bg-card p-3.5 text-sm hover:border-primary/50"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium text-foreground">{c.title}</span>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">{formatUsd(cost)}</span>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span>{c.mode}{c.compare ? " · compare" : ""}</span>
                <span>{metrics.length} turns</span>
                <span>{average != null ? `${average} ms` : "—"}</span>
                <span>{format(c.created_at)}</span>
              </div>
            </Link>
          );
        })}
      </div>
      <div className="mt-6 hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-card font-mono text-[11px] uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Session</th>
              <th className="px-3 py-2 text-left">Mode</th>
              <th className="px-3 py-2 text-right">Turns</th>
              <th className="px-3 py-2 text-right">Avg latency</th>
              <th className="px-3 py-2 text-right">Cost</th>
              <th className="px-3 py-2 text-right">When</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="px-3 py-6 text-center"><LoadingIndicator label="Loading sessions…" /></td></tr>}
            {isError && <tr><td colSpan={6} className="px-3 py-6 text-center text-destructive">Couldn't load sessions. Please try again.</td></tr>}
            {data?.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">No sessions yet.</td></tr>}
            {data?.map(c => {
              const metrics = (c.turns as { metrics: StoredTurnMetrics }[]).map(t => t.metrics);
              const latencies = metrics.map(m => m?.v2vMs).filter((v): v is number => typeof v === "number");
              const average = latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null;
              const cost = metrics.reduce((sum, m) => sum + (m?.cost?.total ?? 0), 0);
              return <tr key={c.id} className="border-t border-border hover:bg-card/60">
                <td className="px-3 py-2"><Link to="/history/$id" params={{ id: c.id }} className="hover:text-primary">{c.title}</Link></td>
                <td className="px-3 py-2 text-muted-foreground">{c.mode}{c.compare ? " · compare" : ""}</td>
                <td className="px-3 py-2 text-right font-mono">{metrics.length}</td>
                <td className="px-3 py-2 text-right font-mono">{average != null ? `${average} ms` : "—"}</td>
                <td className="px-3 py-2 text-right font-mono">{formatUsd(cost)}</td>
                <td className="px-3 py-2 text-right text-muted-foreground">{format(c.created_at)}</td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}