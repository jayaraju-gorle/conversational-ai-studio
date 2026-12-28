import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  ArrowRight,
  Building2,
  Calendar,
  Clock,
  MessageCircle,
  Mic,
  Phone,
  Plus,
  Radio,
  Search,
  StickyNote,
  Trash2,
  Users,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { LoadingIndicator } from "@/components/LoadingIndicator";
import { ClinicBulkImportDialog } from "@/components/clinic/ClinicBulkImportDialog";
import {
  AutoDiscoveryDialog,
  extractPendingClaims,
  PendingClaimsPanel,
} from "@/components/clinic/AdminGrowthTools";
import { PendingPilotsPanel } from "@/components/clinic/PendingPilotsPanel";
import {
  OnDemandOnboardDialog,
  type OnDemandOnboardTarget,
} from "@/components/clinic/OnDemandOnboardDialog";
import { AddProspectDialog } from "@/components/clinic/AddProspectDialog";
import { FieldQuickCheckBar } from "@/components/clinic/FieldQuickCheckBar";
import { ProspectTrackerImportDialog } from "@/components/clinic/ProspectTrackerImportDialog";
import {
  BusinessNotesDialog,
  type NotesDialogAccount,
} from "@/components/clinic/BusinessNotesDialog";
import { readLastUpdatedBy } from "@/lib/clinic-store";
import {
  ADMIN_NOTIFICATIONS_QUERY_KEY,
  isLeadAwaitingAction,
  resolveInboundLeadStage,
  stageToLeadStatus,
} from "@/lib/admin-notifications";
import { extractPendingPilots, readClinicPilot } from "@/lib/pilot-setup";
import { PUBLIC_SAMPLE_BUSINESS_ID } from "@/lib/public-clinic-demo";
import { DEMO_BUSINESS_SETTING_KEY, parseDemoBusinessId } from "@/lib/demo-business";
import { useSiteAdmin } from "@/hooks/use-site-admin";
import { getBusinessAppointmentStats } from "@/lib/business-crm.functions";
import {
  buildCallHref,
  buildWhatsAppReachUrl,
  CRM_INBOUND_META_SETTING_KEY,
  CRM_PROSPECTS_SETTING_KEY,
  LEAD_STAGE_MAP,
  LEAD_STAGES,
  mergeClinicCrm,
  normalizePhoneDigits,
  parseInboundLeadMetaMap,
  parseManualProspects,
  readClinicCrm,
  type ClinicAppointmentStats,
  type ClinicCrmData,
  type LeadStage,
  type ParsedTrackerEntry,
  type PhoneLookupMatch,
  type PhoneLookupRecord,
  type ProspectiveLead,
} from "@/lib/business-crm";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/businesses")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Businesses CRM — Conversational Flows Studio" },
      {
        name: "description",
        content:
          "Manage client businesses and prospective leads, track stages, reach via WhatsApp or phone, capture voice notes, and monitor appointment activity.",
      },
      { property: "og:title", content: "Businesses CRM — Conversational Flows Studio" },
      {
        property: "og:description",
        content:
          "Manage client businesses and prospective leads, track stages, reach via WhatsApp or phone, capture voice notes, and monitor appointment activity.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Clinics,
});

type ViewScope = "all" | "with_info" | "prospects";
type ActivityFilter = "all" | "active_only" | "no_appointments";

type NotesTarget =
  | { kind: "clinic"; clinicId: string }
  | { kind: "manual_prospect"; prospectId: string }
  | { kind: "inbound_lead"; leadId: string };

function AppointmentActivityBadge({ stats }: { stats?: ClinicAppointmentStats | undefined }) {
  if (!stats || stats.level === "none") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
        <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />
        No appointments yet
      </span>
    );
  }

  if (stats.level === "active") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:ring-emerald-800"
        title={`${stats.last7Days} in last 7 days · ${stats.last30Days} in last 30 days · ${stats.total} total (${stats.confirmed} confirmed)`}
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        Actively booking · {stats.last7Days > 0 ? `${stats.last7Days} in 7d` : `${stats.last30Days} in 30d`} ({stats.total} total)
      </span>
    );
  }

  if (stats.level === "recent") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-800 ring-1 ring-inset ring-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:ring-sky-800"
        title={`${stats.last30Days} in last 30 days · ${stats.total} total (${stats.confirmed} confirmed)`}
      >
        <Activity className="h-3 w-3" />
        Recent bookings · {stats.last30Days} in 30d ({stats.total} total)
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:ring-amber-800"
      title={
        stats.lastAppointmentAt
          ? `Last appointment: ${new Date(stats.lastAppointmentAt).toLocaleDateString()}`
          : undefined
      }
    >
      <Clock className="h-3 w-3" />
      Quiet · {stats.total} past{" "}
      {stats.lastAppointmentAt
        ? `(last ${new Date(stats.lastAppointmentAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })})`
        : ""}
    </span>
  );
}

function Clinics() {
  const { user } = Route.useRouteContext();
  const { data: isAdmin = false } = useSiteAdmin(user.id);
  const queryClient = useQueryClient();
  const fetchAppointmentStats = useServerFn(getBusinessAppointmentStats);

  const [viewScope, setViewScope] = useState<ViewScope>("all");
  const [stageFilter, setStageFilter] = useState<LeadStage | "all">("all");
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [notesTarget, setNotesTarget] = useState<NotesTarget | null>(null);
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [onboardTarget, setOnboardTarget] = useState<OnDemandOnboardTarget | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["clinics"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clinics")
        .select("id,name,phone,email,address,created_at,updated_at,call_settings,test_code")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const statsQuery = useQuery({
    queryKey: ["clinic-appointment-stats"],
    queryFn: () => fetchAppointmentStats(),
    staleTime: 60_000,
  });

  const demoQuery = useQuery({
    queryKey: ["demo-business-default"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", DEMO_BUSINESS_SETTING_KEY)
        .maybeSingle();
      if (error) throw error;
      return parseDemoBusinessId(data?.value);
    },
  });

  const manualProspectsQuery = useQuery({
    queryKey: ["crm-manual-prospects"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", CRM_PROSPECTS_SETTING_KEY)
        .maybeSingle();
      if (error) throw error;
      return parseManualProspects(data?.value);
    },
  });

  const inboundLeadsQuery = useQuery({
    queryKey: ["crm-inbound-leads"],
    enabled: isAdmin,
    queryFn: async () => {
      const [{ data: leadsRows, error: leadsErr }, { data: metaRow, error: metaErr }] =
        await Promise.all([
          supabase
            .from("leads")
            .select("id,name,company,email,phone,interest,status,created_at")
            .order("created_at", { ascending: false })
            .limit(200),
          supabase
            .from("app_settings")
            .select("value")
            .eq("key", CRM_INBOUND_META_SETTING_KEY)
            .maybeSingle(),
        ]);
      if (leadsErr) throw leadsErr;
      if (metaErr) throw metaErr;
      return {
        leads: leadsRows ?? [],
        metaMap: parseInboundLeadMetaMap(metaRow?.value),
      };
    },
  });

  const demoMutation = useMutation({
    mutationFn: async (clinicId: string | null) => {
      const { error } = await supabase.from("app_settings").upsert({
        key: DEMO_BUSINESS_SETTING_KEY,
        value: { clinic_id: clinicId },
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      return clinicId;
    },
    onSuccess: (clinicId) => {
      queryClient.setQueryData(["demo-business-default"], clinicId);
      const name = data?.find((clinic) => clinic.id === clinicId)?.name;
      toast.success(
        name
          ? `${name} is now the default demo on website, WhatsApp and phone.`
          : "Public demos are back to Aura Health Clinic on every channel.",
      );
    },
    onError: () => toast.error("Couldn't change the demo business. Please try again."),
  });

  const clinicCrmMutation = useMutation({
    mutationFn: async ({
      clinicId,
      callSettings,
      crm,
    }: {
      clinicId: string;
      callSettings: unknown;
      crm: ClinicCrmData;
    }) => {
      const merged = mergeClinicCrm(callSettings, crm);
      const { error } = await supabase
        .from("clinics")
        .update({
          call_settings: merged as unknown as NonNullable<Json>,
          updated_at: new Date().toISOString(),
        })
        .eq("id", clinicId);
      if (error) throw error;
      return { clinicId, merged };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["clinics"] });
    },
    onError: () => toast.error("Couldn't save CRM changes. Please try again."),
  });

  const manualProspectsMutation = useMutation({
    mutationFn: async (nextList: ProspectiveLead[]) => {
      const { error } = await supabase.from("app_settings").upsert({
        key: CRM_PROSPECTS_SETTING_KEY,
        value: nextList as unknown as NonNullable<Json>,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      return nextList;
    },
    onSuccess: (nextList) => {
      queryClient.setQueryData(["crm-manual-prospects"], nextList);
    },
    onError: () => toast.error("Couldn't save prospective leads. Please try again."),
  });

  const inboundMetaMutation = useMutation({
    mutationFn: async ({
      nextMap,
      leadId,
      nextStatus,
    }: {
      nextMap: Record<string, ClinicCrmData>;
      leadId?: string;
      nextStatus?: "new" | "contacted" | "closed";
    }) => {
      const { error } = await supabase.from("app_settings").upsert({
        key: CRM_INBOUND_META_SETTING_KEY,
        value: nextMap as unknown as NonNullable<Json>,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      if (leadId && nextStatus) {
        const { error: statusError } = await supabase
          .from("leads")
          .update({ status: nextStatus })
          .eq("id", leadId);
        if (statusError) throw statusError;
      }
      return nextMap;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["crm-inbound-leads"] });
      void queryClient.invalidateQueries({ queryKey: ["crm-inbound-meta"] });
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
      void queryClient.invalidateQueries({ queryKey: ADMIN_NOTIFICATIONS_QUERY_KEY });
    },
    onError: () => toast.error("Couldn't save lead updates. Please try again."),
  });

  const appointmentStats = statsQuery.data ?? {};
  const defaultId = demoQuery.data ?? null;
  const defaultName = data?.find((clinic) => clinic.id === defaultId)?.name;

  const newInboundLeadsCount = useMemo(() => {
    if (!isAdmin) return 0;
    const inboundRows = inboundLeadsQuery.data?.leads ?? [];
    const metaMap = inboundLeadsQuery.data?.metaMap ?? {};
    return inboundRows.filter((lead) => isLeadAwaitingAction(lead, metaMap)).length;
  }, [isAdmin, inboundLeadsQuery.data]);

  // Combine manual prospects + inbound leads into unified Prospective Leads (without business info)
  const prospectiveLeads: ProspectiveLead[] = useMemo(() => {
    if (!isAdmin) return [];
    const manual = manualProspectsQuery.data ?? [];
    const inboundRows = inboundLeadsQuery.data?.leads ?? [];
    const metaMap = inboundLeadsQuery.data?.metaMap ?? {};

    const inboundMapped: ProspectiveLead[] = inboundRows.map((lead) => {
      const meta = metaMap[lead.id];
      const businessName = lead.company?.trim() || lead.name?.trim() || lead.email;
      const contactName =
        meta?.contact_name || (lead.company?.trim() ? lead.name?.trim() : undefined);
      return {
        id: lead.id,
        business_name: businessName,
        ...(contactName ? { contact_name: contactName } : {}),
        phone: lead.phone?.trim() ?? "",
        email: lead.email,
        ...(lead.interest?.trim() ? { interest: lead.interest.trim() } : {}),
        source: "inbound",
        stage: resolveInboundLeadStage(lead.status, meta),
        notes: meta?.notes ?? [],
        last_contacted_at: meta?.last_contacted_at ?? null,
        next_follow_up: meta?.next_follow_up ?? null,
        created_at: lead.created_at,
        updated_at: lead.created_at,
      };
    });

    return [...manual, ...inboundMapped].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }, [isAdmin, manualProspectsQuery.data, inboundLeadsQuery.data]);

  const clinicsWithCrm = useMemo(() => {
    return (data ?? []).map((clinic) => ({
      clinic,
      crm: readClinicCrm(clinic.call_settings),
      stats: appointmentStats[clinic.id],
    }));
  }, [data, appointmentStats]);

  const phoneLookupRecords: PhoneLookupRecord[] = useMemo(() => {
    const clinicRecords: PhoneLookupRecord[] = clinicsWithCrm
      .filter((item) => item.clinic.id !== PUBLIC_SAMPLE_BUSINESS_ID)
      .map(({ clinic, crm }) => ({
        kind: "clinic",
        id: clinic.id,
        businessName: clinic.name,
        contactName: crm.contact_name,
        phone: clinic.phone,
        shortCode: clinic.test_code,
        stage: crm.stage,
        notes: crm.notes,
        lastContactedAt: crm.last_contacted_at,
        nextFollowUp: crm.next_follow_up,
      }));
    const prospectRecords: PhoneLookupRecord[] = prospectiveLeads.map((lead) => ({
      kind: lead.source === "manual" ? "manual_prospect" : "inbound_lead",
      id: lead.id,
      businessName: lead.business_name,
      contactName: lead.contact_name,
      phone: lead.phone,
      stage: lead.stage,
      notes: lead.notes,
      lastContactedAt: lead.last_contacted_at,
      nextFollowUp: lead.next_follow_up,
    }));
    return [...clinicRecords, ...prospectRecords];
  }, [clinicsWithCrm, prospectiveLeads]);

  // Pipeline counts across all businesses + prospective leads
  const stageCounts = useMemo(() => {
    const counts: Record<LeadStage, number> = {
      new: 0,
      contacted: 0,
      demo_sent: 0,
      pilot_live: 0,
      active: 0,
      paused: 0,
    };
    for (const item of clinicsWithCrm) {
      if (item.clinic.id === PUBLIC_SAMPLE_BUSINESS_ID) continue;
      counts[item.crm.stage] += 1;
    }
    for (const lead of prospectiveLeads) {
      counts[lead.stage] += 1;
    }
    return counts;
  }, [clinicsWithCrm, prospectiveLeads]);

  const activelyBookingCount = useMemo(
    () =>
      clinicsWithCrm.filter(
        (item) =>
          item.clinic.id !== PUBLIC_SAMPLE_BUSINESS_ID &&
          (item.stats?.level === "active" || item.stats?.level === "recent"),
      ).length,
    [clinicsWithCrm],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredClinics = useMemo(() => {
    return clinicsWithCrm.filter(({ clinic, crm, stats }) => {
      if (stageFilter !== "all" && crm.stage !== stageFilter) return false;
      if (activityFilter === "active_only" && stats?.level !== "active" && stats?.level !== "recent") {
        return false;
      }
      if (activityFilter === "no_appointments" && stats && stats.total > 0) return false;
      if (!normalizedQuery) return true;
      const haystack = [
        clinic.name,
        clinic.phone,
        clinic.address,
        clinic.test_code,
        crm.contact_name,
        ...crm.notes.map((n) => n.text),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [clinicsWithCrm, stageFilter, activityFilter, normalizedQuery]);

  const filteredProspects = useMemo(() => {
    return prospectiveLeads.filter((lead) => {
      if (stageFilter !== "all" && lead.stage !== stageFilter) return false;
      if (!normalizedQuery) return true;
      const haystack = [
        lead.business_name,
        lead.contact_name,
        lead.phone,
        lead.email,
        lead.address,
        lead.interest,
        ...lead.notes.map((n) => n.text),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [prospectiveLeads, stageFilter, normalizedQuery]);

  // Resolve currently open notes dialog account
  const activeNotesAccount: NotesDialogAccount | null = useMemo(() => {
    if (!notesTarget) return null;
    if (notesTarget.kind === "clinic") {
      const found = clinicsWithCrm.find((c) => c.clinic.id === notesTarget.clinicId);
      if (!found) return null;
      return {
        id: found.clinic.id,
        businessName: found.clinic.name,
        shortCode: found.clinic.test_code,
        phone: found.clinic.phone,
        email: found.clinic.email,
        subtitle: found.clinic.address || "Business profile set up in portal",
        crm: found.crm,
      };
    }
    const targetId =
      notesTarget.kind === "manual_prospect" ? notesTarget.prospectId : notesTarget.leadId;
    const found = prospectiveLeads.find((p) => p.id === targetId);
    if (!found) return null;
    return {
      id: found.id,
      businessName: found.business_name,
      phone: found.phone,
      email: found.email,
      subtitle:
        found.source === "inbound"
          ? `Inbound lead${found.interest ? ` · ${found.interest}` : ""}`
          : found.address || "Prospective lead (no business info yet)",
      crm: {
        stage: found.stage,
        notes: found.notes,
        contact_name: found.contact_name,
        last_contacted_at: found.last_contacted_at,
        next_follow_up: found.next_follow_up,
      },
    };
  }, [notesTarget, clinicsWithCrm, prospectiveLeads]);

  const updateClinicCrm = async (clinicId: string, nextCrm: ClinicCrmData, silent = false) => {
    const row = data?.find((c) => c.id === clinicId);
    if (!row) return;
    await clinicCrmMutation.mutateAsync({
      clinicId,
      callSettings: row.call_settings,
      crm: nextCrm,
    });
    if (!silent) toast.success("Business CRM updated");
  };

  const updateProspectCrm = async (lead: ProspectiveLead, nextCrm: ClinicCrmData, silent = false) => {
    if (lead.source === "manual") {
      const current = manualProspectsQuery.data ?? [];
      const now = new Date().toISOString();
      const nextList = current.map((item) =>
        item.id === lead.id
          ? {
              ...item,
              stage: nextCrm.stage,
              notes: nextCrm.notes,
              contact_name: nextCrm.contact_name,
              last_contacted_at: nextCrm.last_contacted_at ?? null,
              next_follow_up: nextCrm.next_follow_up ?? null,
              updated_at: now,
            }
          : item,
      );
      await manualProspectsMutation.mutateAsync(nextList);
    } else {
      const currentMap = inboundLeadsQuery.data?.metaMap ?? {};
      await inboundMetaMutation.mutateAsync({
        nextMap: {
          ...currentMap,
          [lead.id]: nextCrm,
        },
        leadId: lead.id,
        nextStatus: stageToLeadStatus(nextCrm.stage),
      });
    }
    if (!silent) toast.success("Lead updated");
  };

  const handleSaveNotesDialog = async (nextCrm: ClinicCrmData) => {
    if (!notesTarget) return;
    if (notesTarget.kind === "clinic") {
      await updateClinicCrm(notesTarget.clinicId, nextCrm);
      return;
    }
    const targetId =
      notesTarget.kind === "manual_prospect" ? notesTarget.prospectId : notesTarget.leadId;
    const lead = prospectiveLeads.find((p) => p.id === targetId);
    if (lead) await updateProspectCrm(lead, nextCrm);
  };

  const handleLogOutreachFromDialog = () => {
    if (!notesTarget || !activeNotesAccount) return;
    const stamped: ClinicCrmData = {
      ...activeNotesAccount.crm,
      last_contacted_at: new Date().toISOString(),
      stage: activeNotesAccount.crm.stage === "new" ? "contacted" : activeNotesAccount.crm.stage,
    };
    if (notesTarget.kind === "clinic") {
      void updateClinicCrm(notesTarget.clinicId, stamped, true);
    } else {
      const targetId =
        notesTarget.kind === "manual_prospect" ? notesTarget.prospectId : notesTarget.leadId;
      const lead = prospectiveLeads.find((p) => p.id === targetId);
      if (lead) void updateProspectCrm(lead, stamped, true);
    }
  };

  const handleAddProspect = async (prospect: ProspectiveLead) => {
    const current = manualProspectsQuery.data ?? [];
    await manualProspectsMutation.mutateAsync([prospect, ...current]);
    toast.success(`${prospect.business_name} added to prospective leads`);
  };

  const handleDeleteManualProspect = async (prospect: ProspectiveLead) => {
    const current = manualProspectsQuery.data ?? [];
    await manualProspectsMutation.mutateAsync(current.filter((p) => p.id !== prospect.id));
    toast.success(`Removed ${prospect.business_name}`);
  };

  const handleImportTracker = async (
    rows: Array<{ entry: ParsedTrackerEntry; matchedClinicId: string | null }>,
  ) => {
    let updatedClinics = 0;
    let addedProspects = 0;
    let updatedProspects = 0;
    const now = new Date().toISOString();
    let nextManualProspects = [...(manualProspectsQuery.data ?? [])];

    for (const { entry, matchedClinicId } of rows) {
      const noteObj = entry.noteText.trim()
        ? {
            id: crypto.randomUUID(),
            text: entry.noteText.trim(),
            source: "typed" as const,
            created_at: entry.last_contacted_at ?? now,
          }
        : null;

      if (matchedClinicId) {
        const clinicRow = data?.find((c) => c.id === matchedClinicId);
        if (clinicRow) {
          const existingCrm = readClinicCrm(clinicRow.call_settings);
          const alreadyHasNote =
            noteObj && existingCrm.notes.some((n) => n.text.trim() === noteObj.text);
          await clinicCrmMutation.mutateAsync({
            clinicId: matchedClinicId,
            callSettings: clinicRow.call_settings,
            crm: {
              ...existingCrm,
              stage: entry.stage,
              ...(entry.contact_name
                ? { contact_name: entry.contact_name }
                : existingCrm.contact_name
                  ? { contact_name: existingCrm.contact_name }
                  : {}),
              last_contacted_at: entry.last_contacted_at ?? existingCrm.last_contacted_at ?? null,
              next_follow_up: entry.next_follow_up ?? existingCrm.next_follow_up ?? null,
              notes: noteObj && !alreadyHasNote ? [noteObj, ...existingCrm.notes] : existingCrm.notes,
            },
          });
          updatedClinics += 1;
        }
        continue;
      }

      const entryDigits = normalizePhoneDigits(entry.phone);
      const existingIdx = nextManualProspects.findIndex(
        (p) =>
          (entryDigits && normalizePhoneDigits(p.phone) === entryDigits) ||
          p.business_name.trim().toLowerCase() === entry.business_name.trim().toLowerCase(),
      );

      if (existingIdx >= 0) {
        const existing = nextManualProspects[existingIdx]!;
        const alreadyHasNote =
          noteObj && existing.notes.some((n) => n.text.trim() === noteObj.text);
        nextManualProspects[existingIdx] = {
          ...existing,
          stage: entry.stage,
          ...(entry.contact_name ? { contact_name: entry.contact_name } : {}),
          phone: entry.phone || existing.phone,
          last_contacted_at: entry.last_contacted_at ?? existing.last_contacted_at ?? null,
          next_follow_up: entry.next_follow_up ?? existing.next_follow_up ?? null,
          notes: noteObj && !alreadyHasNote ? [noteObj, ...existing.notes] : existing.notes,
          updated_at: now,
        };
        updatedProspects += 1;
      } else {
        nextManualProspects = [
          {
            id: crypto.randomUUID(),
            business_name: entry.business_name,
            ...(entry.contact_name ? { contact_name: entry.contact_name } : {}),
            phone: entry.phone,
            source: "manual",
            stage: entry.stage,
            notes: noteObj ? [noteObj] : [],
            last_contacted_at: entry.last_contacted_at,
            next_follow_up: entry.next_follow_up,
            created_at: entry.last_contacted_at ?? now,
            updated_at: now,
          },
          ...nextManualProspects,
        ];
        addedProspects += 1;
      }
    }

    if (addedProspects > 0 || updatedProspects > 0) {
      await manualProspectsMutation.mutateAsync(nextManualProspects);
    }

    const parts = [
      updatedClinics ? `${updatedClinics} clinic${updatedClinics === 1 ? "" : "s"} updated` : null,
      addedProspects ? `${addedProspects} prospect${addedProspects === 1 ? "" : "s"} added` : null,
      updatedProspects
        ? `${updatedProspects} prospect${updatedProspects === 1 ? "" : "s"} updated`
        : null,
    ].filter(Boolean);
    toast.success(parts.length ? `Tracker imported: ${parts.join(", ")}.` : "No changes to import.");
  };

  const handleOpenNotesForMatch = (match: PhoneLookupMatch) => {
    if (match.kind === "clinic") {
      setNotesTarget({ kind: "clinic", clinicId: match.id });
    } else if (match.kind === "manual_prospect") {
      setNotesTarget({ kind: "manual_prospect", prospectId: match.id });
    } else {
      setNotesTarget({ kind: "inbound_lead", leadId: match.id });
    }
  };

  const handleLogOutreachForMatch = (match: PhoneLookupMatch) => {
    const stamped: ClinicCrmData = {
      stage: match.stage === "new" ? "contacted" : match.stage,
      notes: match.notes,
      contact_name: match.contactName,
      last_contacted_at: new Date().toISOString(),
      next_follow_up: match.nextFollowUp ?? null,
    };
    if (match.kind === "clinic") {
      void updateClinicCrm(match.id, stamped, true);
    } else {
      const lead = prospectiveLeads.find((p) => p.id === match.id);
      if (lead) void updateProspectCrm(lead, stamped, true);
    }
  };

  const isSavingCrm =
    clinicCrmMutation.isPending ||
    manualProspectsMutation.isPending ||
    inboundMetaMutation.isPending;

  const pendingPilots = useMemo(
    () => (isAdmin ? extractPendingPilots(data ?? []) : []),
    [isAdmin, data],
  );

  const pendingClaims = useMemo(
    () => (isAdmin ? extractPendingClaims(data ?? []) : []),
    [isAdmin, data],
  );

  const showClinicsSection = viewScope === "all" || viewScope === "with_info";
  const showProspectsSection = isAdmin && (viewScope === "all" || viewScope === "prospects");

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 overflow-x-hidden p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Businesses CRM</h1>
          <p className="text-sm text-muted-foreground">
            Manage client accounts and prospective leads, track stages, reach out via WhatsApp or
            phone, dictate notes, and monitor live booking activity.
          </p>
        </div>
        {isAdmin && (
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <AddProspectDialog
              existingRecords={phoneLookupRecords}
              saving={manualProspectsMutation.isPending}
              onAdd={handleAddProspect}
            />
            <ProspectTrackerImportDialog
              existingClinics={(data ?? []).map((c) => ({
                id: c.id,
                name: c.name,
                phone: c.phone,
              }))}
              existingProspectPhones={
                new Set(
                  (manualProspectsQuery.data ?? [])
                    .map((p) => normalizePhoneDigits(p.phone))
                    .filter(Boolean),
                )
              }
              importing={clinicCrmMutation.isPending || manualProspectsMutation.isPending}
              onImport={handleImportTracker}
            />
            <AutoDiscoveryDialog />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9"
              onClick={() => {
                setOnboardTarget({ query: "" });
                setOnboardOpen(true);
              }}
            >
              <Wand2 className="h-4 w-4 text-primary" />
              Quick Onboard
            </Button>
            <ClinicBulkImportDialog
              userId={user.id}
              existingNames={new Set((data ?? []).map((c) => c.name.trim().toLowerCase()))}
              existingCodes={
                new Set(
                  (data ?? [])
                    .map((c) => c.test_code?.trim().toUpperCase())
                    .filter((v): v is string => Boolean(v)),
                )
              }
            />
            <Button asChild>
              <Link to="/clinics/new">
                <Plus className="h-4 w-4" /> New business
              </Link>
            </Button>
          </div>
        )}
      </div>

      {/* Pending Self-Serve Pilot Approvals (Super Admin gate before AI activation) */}
      {isAdmin && <PendingPilotsPanel items={pendingPilots} />}

      {/* Pending Business Claim Requests (1-click Admin Approval) */}
      {isAdmin && <PendingClaimsPanel items={pendingClaims} />}

      {/* Mobile-first Field Phone Lookup & Quick Prospect Capture */}
      {isAdmin && (
        <FieldQuickCheckBar
          records={phoneLookupRecords}
          saving={manualProspectsMutation.isPending}
          onAddProspect={handleAddProspect}
          onOpenNotes={handleOpenNotesForMatch}
          onLogOutreach={handleLogOutreachForMatch}
        />
      )}

      {/* Pipeline Summary KPI Strip */}
      <section aria-label="Pipeline summary" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setViewScope("with_info");
            setActivityFilter("all");
          }}
          className={cn(
            "rounded-xl border bg-card p-3.5 text-left transition-colors hover:border-primary/50",
            viewScope === "with_info" && activityFilter === "all"
              ? "border-primary ring-1 ring-primary/30"
              : "border-border",
          )}
        >
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Building2 className="h-3.5 w-3.5 text-primary" />
            With business info
          </p>
          <p className="mt-1 text-2xl font-semibold">{clinicsWithCrm.length}</p>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setViewScope("prospects");
              setActivityFilter("all");
            }}
            className={cn(
              "rounded-xl border bg-card p-3.5 text-left transition-colors hover:border-primary/50",
              viewScope === "prospects" ? "border-primary ring-1 ring-primary/30" : "border-border",
            )}
          >
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Users className="h-3.5 w-3.5 text-amber-600" />
              Prospective leads
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <p className="text-2xl font-semibold">{prospectiveLeads.length}</p>
              {newInboundLeadsCount > 0 && (
                <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {newInboundLeadsCount} new
                </span>
              )}
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setViewScope("with_info");
            setActivityFilter((prev) => (prev === "active_only" ? "all" : "active_only"));
          }}
          className={cn(
            "rounded-xl border bg-card p-3.5 text-left transition-colors hover:border-emerald-500/50",
            activityFilter === "active_only"
              ? "border-emerald-500 ring-1 ring-emerald-500/30"
              : "border-border",
          )}
        >
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Activity className="h-3.5 w-3.5 text-emerald-600" />
            Getting appointments
          </p>
          <p className="mt-1 text-2xl font-semibold text-emerald-700 dark:text-emerald-400">
            {activelyBookingCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewScope("all");
            setStageFilter("pilot_live");
            setActivityFilter("all");
          }}
          className={cn(
            "rounded-xl border bg-card p-3.5 text-left transition-colors hover:border-primary/50",
            stageFilter === "pilot_live"
              ? "border-amber-500 ring-1 ring-amber-500/30"
              : "border-border",
          )}
        >
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Radio className="h-3.5 w-3.5 text-amber-600" />
            Pilot Live / Active
          </p>
          <p className="mt-1 text-2xl font-semibold">
            {stageCounts.pilot_live + stageCounts.active}
          </p>
        </button>
      </section>

      {/* Search, View Scope & Stage Pipeline Filters */}
      <section className="space-y-2.5 rounded-xl border border-border bg-card p-3.5 sm:space-y-3 sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search businesses, leads, phone, or notes"
              placeholder="Search name, phone, area, or notes…"
              className="h-10 pl-9 pr-8 text-sm sm:h-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Segmented View Scope Switcher */}
          <div
            role="tablist"
            aria-label="Account view"
            className={cn(
              "grid gap-1 rounded-lg bg-muted p-1 sm:inline-flex sm:w-auto",
              isAdmin ? "grid-cols-3" : "grid-cols-2",
            )}
          >
            {(
              [
                { id: "all", label: `All (${clinicsWithCrm.length + prospectiveLeads.length})` },
                { id: "with_info", label: `Info (${clinicsWithCrm.length})`, desktopLabel: `With info (${clinicsWithCrm.length})` },
                ...(isAdmin
                  ? [
                      {
                        id: "prospects" as const,
                        label: `Leads (${prospectiveLeads.length})`,
                        desktopLabel: `Prospective (${prospectiveLeads.length})`,
                      },
                    ]
                  : []),
              ] as Array<{ id: ViewScope; label: string; desktopLabel?: string }>
            ).map((tab) => {
              const active = viewScope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewScope(tab.id)}
                  className={cn(
                    "truncate rounded-md px-2 py-1.5 text-xs font-medium transition-colors sm:px-3",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="sm:hidden">{tab.label}</span>
                  <span className="hidden sm:inline">{tab.desktopLabel ?? tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile: Compact 2-column native dropdowns for Stage & Booking Activity */}
        <div
          className={cn(
            "grid gap-2 sm:hidden",
            showClinicsSection ? "grid-cols-2" : "grid-cols-1",
          )}
        >
          <select
            aria-label="Filter by lead stage"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as LeadStage | "all")}
            className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
          >
            <option value="all">All stages</option>
            {LEAD_STAGES.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.shortLabel} ({stageCounts[stage.id]})
              </option>
            ))}
          </select>

          {showClinicsSection && (
            <select
              aria-label="Filter by appointment activity"
              value={activityFilter}
              onChange={(e) => setActivityFilter(e.target.value as ActivityFilter)}
              className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
            >
              <option value="all">All activity</option>
              <option value="active_only">Getting appointments</option>
              <option value="no_appointments">No appointments yet</option>
            </select>
          )}
        </div>

        {/* Desktop: Stage pipeline filter chips + booking activity select */}
        <div className="hidden sm:flex sm:flex-wrap sm:items-center sm:gap-1.5 sm:pt-1">
          <button
            type="button"
            onClick={() => setStageFilter("all")}
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
              stageFilter === "all"
                ? "bg-foreground text-background"
                : "border border-border bg-background text-muted-foreground hover:text-foreground",
            )}
          >
            All stages
          </button>
          {LEAD_STAGES.map((stage) => {
            const active = stageFilter === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setStageFilter(active ? "all" : stage.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all",
                  active
                    ? `${stage.badgeClass} ring-2 ring-primary/50`
                    : "border border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", stage.dotClass)} />
                {stage.shortLabel}
                <span className="opacity-75">({stageCounts[stage.id]})</span>
              </button>
            );
          })}

          {showClinicsSection && (
            <select
              aria-label="Filter by appointment activity"
              value={activityFilter}
              onChange={(e) => setActivityFilter(e.target.value as ActivityFilter)}
              className="ml-auto h-7 rounded-full border border-border bg-background px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
            >
              <option value="all">All booking activity</option>
              <option value="active_only">Actively getting appointments</option>
              <option value="no_appointments">No appointments yet</option>
            </select>
          )}
        </div>

        {(searchQuery || stageFilter !== "all" || activityFilter !== "all") && (
          <div className="flex items-center justify-between pt-0.5 text-xs text-muted-foreground">
            <span>Filters active</span>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStageFilter("all");
                setActivityFilter("all");
              }}
              className="font-medium text-primary hover:underline"
            >
              Reset filters
            </button>
          </div>
        )}
      </section>

      {/* Default Public Demo Banner (Site Admin) */}
      {isAdmin && (
        <section
          className="rounded-xl border border-border bg-card p-4"
          aria-labelledby="demo-default-heading"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-2xl">
              <h2 id="demo-default-heading" className="flex items-center gap-2 text-sm font-medium">
                <Radio className="h-4 w-4 text-primary" /> Default public demo
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Turn on one business below to make it the starting assistant on website chat and
                voice, WhatsApp, and phone. TRY codes still work during a demo.
              </p>
              {defaultName && (
                <p className="mt-1.5 text-xs font-medium text-primary">
                  Currently live: {defaultName}
                </p>
              )}
            </div>
            {defaultId && (
              <Button
                variant="outline"
                size="sm"
                disabled={demoMutation.isPending}
                onClick={() => demoMutation.mutate(null)}
              >
                Return all channels to Aura
              </Button>
            )}
          </div>
          {demoQuery.isError && (
            <p className="mt-2 text-xs text-destructive">
              Couldn't load the current demo setting. Refresh before changing it.
            </p>
          )}
        </section>
      )}

      {isLoading && <LoadingIndicator />}
      {isError && <p className="text-sm text-destructive">Couldn't load businesses.</p>}

      {/* SECTION 1: Leads WITH Business Info Already Added */}
      {showClinicsSection && (
        <section aria-labelledby="businesses-with-info-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              <h2 id="businesses-with-info-heading" className="text-base font-semibold">
                Businesses with Info Added ({filteredClinics.length})
              </h2>
            </div>
            <span className="text-xs text-muted-foreground">
              Full clinic profiles set up with booking pages &amp; AI assistants
            </span>
          </div>

          {!isLoading && filteredClinics.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              {clinicsWithCrm.length === 0
                ? isAdmin
                  ? "No businesses yet. Add a business or promote a prospective lead to get started."
                  : "No businesses have been assigned to your account yet."
                : "No businesses match your current search or filters."}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredClinics.map(({ clinic: c, crm, stats }) => {
                const isDefault = defaultId === c.id;
                const isPublicSample = c.id === PUBLIC_SAMPLE_BUSINESS_ID;
                const stageMeta = LEAD_STAGE_MAP[crm.stage];
                const waUrl = buildWhatsAppReachUrl(c.phone, c.name, {
                  shortCode: c.test_code,
                });
                const telUrl = buildCallHref(c.phone);
                const latestNote = crm.notes[0];
                const updatedBy = readLastUpdatedBy(c.call_settings);
                const pilotMeta = readClinicPilot(c.call_settings);
                const updatedAt = c.updated_at || c.created_at;
                const byClinicAdmin = updatedBy === "Clinic Admin";

                const logOutreach = () => {
                  void updateClinicCrm(
                    c.id,
                    {
                      ...crm,
                      last_contacted_at: new Date().toISOString(),
                      stage: crm.stage === "new" ? "contacted" : crm.stage,
                    },
                    true,
                  );
                };

                return (
                  <article
                    key={c.id}
                    className={cn(
                      "flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border bg-card shadow-sm transition-colors",
                      isDefault ? "border-primary" : "border-border",
                    )}
                  >
                    <div className="min-w-0 space-y-3 p-4">
                      {/* Top row: Name + Stage selector */}
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              to="/clinics/$id"
                              params={{ id: c.id }}
                              className="break-words font-semibold hover:text-primary hover:underline"
                            >
                              {c.name}
                            </Link>
                            {c.test_code && (
                              <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                                {c.test_code}
                              </span>
                            )}
                            {isDefault && (
                              <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                                Live default
                              </span>
                            )}
                            {pilotMeta?.status === "pending_approval" && (
                              <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                Pilot pending approval
                              </span>
                            )}
                            {pilotMeta?.status === "rejected" && (
                              <span className="shrink-0 rounded-full bg-destructive/15 px-2 py-0.5 text-[11px] font-medium text-destructive">
                                Pilot rejected
                              </span>
                            )}
                          </div>
                          {isPublicSample && (
                            <p className="mt-0.5 text-xs text-primary">
                              Public fictional sample · Mirai across all channels
                            </p>
                          )}
                          <p className="mt-1 break-words text-xs text-muted-foreground">
                            {crm.contact_name ? `${crm.contact_name} · ` : ""}
                            {c.phone || "No phone"}
                            {c.address ? ` · ${c.address}` : ""}
                          </p>
                        </div>

                        {!isPublicSample && (
                          <select
                            aria-label={`Lead stage for ${c.name}`}
                            value={crm.stage}
                            disabled={clinicCrmMutation.isPending}
                            onChange={(e) =>
                              void updateClinicCrm(c.id, {
                                ...crm,
                                stage: e.target.value as LeadStage,
                              })
                            }
                            className={cn(
                              "self-start shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-primary/50",
                              stageMeta.badgeClass,
                            )}
                          >
                            {LEAD_STAGES.map((s) => (
                              <option key={s.id} value={s.id} className="bg-background text-foreground">
                                {s.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      {/* Appointment Activity Indicator + Follow-up */}
                      <div className="flex flex-wrap items-center gap-2">
                        <AppointmentActivityBadge stats={stats} />
                        {crm.next_follow_up && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                            <Calendar className="h-3 w-3" />
                            Follow-up {crm.next_follow_up}
                          </span>
                        )}
                      </div>

                      {/* Latest Note Preview */}
                      {latestNote && (
                        <button
                          type="button"
                          onClick={() => setNotesTarget({ kind: "clinic", clinicId: c.id })}
                          className="block w-full rounded-lg border border-border/80 bg-muted/40 px-3 py-2 text-left transition-colors hover:bg-muted/70"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1 font-medium text-foreground">
                              {latestNote.source === "voice" ? (
                                <Mic className="h-3 w-3 text-primary" />
                              ) : (
                                <StickyNote className="h-3 w-3 text-primary" />
                              )}
                              Latest note{crm.notes.length > 1 ? ` (${crm.notes.length} total)` : ""}
                            </span>
                            <span>
                              {new Date(latestNote.created_at).toLocaleDateString(undefined, {
                                day: "numeric",
                                month: "short",
                              })}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                            {latestNote.text}
                          </p>
                        </button>
                      )}

                      {/* Direct CRM Action CTAs */}
                      <div className="grid grid-cols-2 gap-2 pt-1 sm:flex sm:flex-wrap sm:items-center">
                        {waUrl ? (
                          <Button asChild size="sm" variant="outline" className="h-9 w-full text-xs sm:h-8 sm:w-auto">
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={logOutreach}
                            >
                              <MessageCircle className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              WhatsApp
                            </a>
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" className="h-9 w-full text-xs sm:h-8 sm:w-auto" disabled>
                            <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                            WhatsApp
                          </Button>
                        )}
                        {telUrl ? (
                          <Button asChild size="sm" variant="outline" className="h-9 w-full text-xs sm:h-8 sm:w-auto">
                            <a href={telUrl} onClick={logOutreach}>
                              <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
                              Call clinic
                            </a>
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" className="h-9 w-full text-xs sm:h-8 sm:w-auto" disabled>
                            <Phone className="h-3.5 w-3.5 shrink-0" />
                            Call clinic
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-9 w-full text-xs sm:h-8 sm:w-auto"
                          onClick={() => setNotesTarget({ kind: "clinic", clinicId: c.id })}
                        >
                          <Mic className="h-3.5 w-3.5 shrink-0 text-primary" />
                          {crm.notes.length > 0 ? `Notes (${crm.notes.length})` : "Add note"}
                        </Button>
                        <Button
                          asChild
                          size="sm"
                          variant="secondary"
                          className="h-9 w-full text-xs sm:ml-auto sm:h-8 sm:w-auto"
                        >
                          <Link to="/clinics/$id" params={{ id: c.id }}>
                            Manage <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                          </Link>
                        </Button>
                      </div>

                      {/* Updated metadata */}
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Updated{" "}
                          {new Date(updatedAt).toLocaleString(undefined, {
                            day: "numeric",
                            month: "short",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                        <span
                          className={
                            byClinicAdmin
                              ? "rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200"
                              : "rounded-full bg-muted px-2 py-0.5 font-medium text-muted-foreground"
                          }
                        >
                          by {updatedBy ?? "Super Admin"}
                        </span>
                      </div>
                    </div>

                    {isAdmin && !isPublicSample && (
                      <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2.5">
                        <div className="min-w-0">
                          <label htmlFor={`demo-${c.id}`} className="text-xs font-medium">
                            Use as default demo
                          </label>
                          <p className="text-[11px] text-muted-foreground">
                            Web, WhatsApp &amp; phone
                          </p>
                        </div>
                        <Switch
                          id={`demo-${c.id}`}
                          className="shrink-0"
                          aria-label={`Use ${c.name} as the default demo on all public channels`}
                          checked={isDefault}
                          disabled={
                            demoMutation.isPending || demoQuery.isLoading || demoQuery.isError
                          }
                          onCheckedChange={(checked) => demoMutation.mutate(checked ? c.id : null)}
                        />
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION 2: Prospective Leads WITHOUT Business Info Added */}
      {showProspectsSection && (
        <section
          aria-labelledby="prospective-leads-heading"
          className="space-y-3 border-t border-border pt-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-600" />
              <h2 id="prospective-leads-heading" className="text-base font-semibold">
                Prospective Leads — No Business Info Yet ({filteredProspects.length})
              </h2>
            </div>
            <span className="text-xs text-muted-foreground">
              Outreach prospects &amp; inbound inquiries ready to be onboarded
            </span>
          </div>

          {filteredProspects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              {prospectiveLeads.length === 0
                ? "No prospective leads yet. Click Add prospect above to start tracking outreach."
                : "No prospective leads match your current search or stage filter."}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredProspects.map((lead) => {
                const stageMeta = LEAD_STAGE_MAP[lead.stage];
                const waUrl = buildWhatsAppReachUrl(lead.phone, lead.business_name);
                const telUrl = buildCallHref(lead.phone);
                const latestNote = lead.notes[0];
                const leadCrm: ClinicCrmData = {
                  stage: lead.stage,
                  notes: lead.notes,
                  contact_name: lead.contact_name,
                  last_contacted_at: lead.last_contacted_at,
                  next_follow_up: lead.next_follow_up,
                };

                const openNotes = () =>
                  setNotesTarget(
                    lead.source === "manual"
                      ? { kind: "manual_prospect", prospectId: lead.id }
                      : { kind: "inbound_lead", leadId: lead.id },
                  );

                const logOutreach = () => {
                  void updateProspectCrm(
                    lead,
                    {
                      ...leadCrm,
                      last_contacted_at: new Date().toISOString(),
                      stage: leadCrm.stage === "new" ? "contacted" : leadCrm.stage,
                    },
                    true,
                  );
                };

                const needsSupport = lead.source === "inbound" && lead.stage === "new";

                return (
                  <article
                    key={`${lead.source}-${lead.id}`}
                    className={cn(
                      "flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border p-4 shadow-sm",
                      needsSupport
                        ? "border-primary/50 bg-primary/5"
                        : "border-dashed border-border bg-card/80",
                    )}
                  >
                    <div className="min-w-0 space-y-3">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="break-words font-semibold">{lead.business_name}</span>
                            <span
                              className={
                                lead.source === "inbound"
                                  ? "shrink-0 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-sky-800 ring-1 ring-inset ring-sky-200"
                                  : "shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                              }
                            >
                              {lead.source === "inbound" ? "Inbound lead" : "Manual prospect"}
                            </span>
                            {needsSupport && (
                              <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                                Needs manual support
                              </span>
                            )}
                          </div>
                          <p className="mt-1 break-words text-xs text-muted-foreground">
                            {[lead.contact_name, lead.phone, lead.email, lead.address]
                              .filter(Boolean)
                              .join(" · ") || "No contact details added yet"}
                          </p>
                          {lead.interest && (
                            <p className="mt-1 break-words text-xs text-muted-foreground">
                              Interest: {lead.interest}
                            </p>
                          )}
                        </div>

                        <select
                          aria-label={`Lead stage for ${lead.business_name}`}
                          value={lead.stage}
                          disabled={isSavingCrm}
                          onChange={(e) =>
                            void updateProspectCrm(lead, {
                              ...leadCrm,
                              stage: e.target.value as LeadStage,
                            })
                          }
                          className={cn(
                            "self-start shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-primary/50",
                            stageMeta.badgeClass,
                          )}
                        >
                          {LEAD_STAGES.map((s) => (
                            <option key={s.id} value={s.id} className="bg-background text-foreground">
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {lead.next_follow_up && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          Follow-up {lead.next_follow_up}
                        </span>
                      )}

                      {latestNote && (
                        <button
                          type="button"
                          onClick={openNotes}
                          className="block w-full rounded-lg border border-border/80 bg-muted/40 px-3 py-2 text-left transition-colors hover:bg-muted/70"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1 font-medium text-foreground">
                              {latestNote.source === "voice" ? (
                                <Mic className="h-3 w-3 text-primary" />
                              ) : (
                                <StickyNote className="h-3 w-3 text-primary" />
                              )}
                              Latest note{lead.notes.length > 1 ? ` (${lead.notes.length} total)` : ""}
                            </span>
                            <span>
                              {new Date(latestNote.created_at).toLocaleDateString(undefined, {
                                day: "numeric",
                                month: "short",
                              })}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                            {latestNote.text}
                          </p>
                        </button>
                      )}

                      {/* Direct CRM CTAs + Promote to Business */}
                      <div className="grid grid-cols-2 gap-2 pt-1 sm:flex sm:flex-wrap sm:items-center">
                        {waUrl ? (
                          <Button asChild size="sm" variant="outline" className="h-9 w-full text-xs sm:h-8 sm:w-auto">
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={logOutreach}
                            >
                              <MessageCircle className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              WhatsApp
                            </a>
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" className="h-9 w-full text-xs sm:h-8 sm:w-auto" disabled>
                            <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                            WhatsApp
                          </Button>
                        )}
                        {telUrl ? (
                          <Button asChild size="sm" variant="outline" className="h-9 w-full text-xs sm:h-8 sm:w-auto">
                            <a href={telUrl} onClick={logOutreach}>
                              <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
                              Call
                            </a>
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" className="h-9 w-full text-xs sm:h-8 sm:w-auto" disabled>
                            <Phone className="h-3.5 w-3.5 shrink-0" />
                            Call
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-9 w-full text-xs sm:h-8 sm:w-auto"
                          onClick={openNotes}
                        >
                          <Mic className="h-3.5 w-3.5 shrink-0 text-primary" />
                          {lead.notes.length > 0 ? `Notes (${lead.notes.length})` : "Add note"}
                        </Button>
                        {isAdmin && (
                          <Button
                            type="button"
                            size="sm"
                            className="h-9 w-full text-xs sm:ml-auto sm:h-8 sm:w-auto"
                            onClick={() => {
                              const queryParts = [
                                lead.business_name,
                                lead.address || "Hyderabad",
                              ]
                                .filter(Boolean)
                                .join(" ");
                              setOnboardTarget({
                                query: queryParts,
                                title: lead.business_name,
                                overridePhone: lead.phone || undefined,
                                overrideEmail: lead.email || undefined,
                                crm: leadCrm,
                                manualProspectId: lead.source === "manual" ? lead.id : undefined,
                                inboundLeadId: lead.source === "inbound" ? lead.id : undefined,
                              });
                              setOnboardOpen(true);
                            }}
                          >
                            <Wand2 className="h-3.5 w-3.5 shrink-0" />
                            Auto-onboard
                          </Button>
                        )}
                        <Button asChild size="sm" variant="secondary" className={cn("h-9 w-full text-xs sm:h-8 sm:w-auto", !isAdmin && "sm:ml-auto")}>
                          <Link
                            to="/clinics/new"
                            search={{
                              name: lead.business_name,
                              phone: lead.phone || undefined,
                              email: lead.email || undefined,
                              address: lead.address || undefined,
                            }}
                          >
                            <Plus className="h-3.5 w-3.5 shrink-0" />
                            Manual form
                          </Link>
                        </Button>
                        {lead.source === "manual" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="col-span-2 h-8 text-xs text-muted-foreground hover:text-destructive sm:col-span-1 sm:w-8 sm:px-0"
                            aria-label={`Remove ${lead.business_name}`}
                            disabled={manualProspectsMutation.isPending}
                            onClick={() => void handleDeleteManualProspect(lead)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span className="sm:hidden">Remove prospect</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Notes & Voice Transcription Dialog */}
      <BusinessNotesDialog
        account={activeNotesAccount}
        open={Boolean(notesTarget)}
        onOpenChange={(open) => {
          if (!open) setNotesTarget(null);
        }}
        saving={isSavingCrm}
        onSave={handleSaveNotesDialog}
        onLogOutreach={handleLogOutreachFromDialog}
      />

      {/* On-Demand Google Places Clinic Auto-Onboard Dialog */}
      {isAdmin && (
        <OnDemandOnboardDialog
          open={onboardOpen}
          onOpenChange={(open) => {
            setOnboardOpen(open);
            if (!open) setOnboardTarget(null);
          }}
          target={onboardTarget}
          onOnboarded={(_res, manualProspectId, inboundLeadId) => {
            if (manualProspectId) {
              const current = manualProspectsQuery.data ?? [];
              const next = current.filter((p) => p.id !== manualProspectId);
              if (next.length !== current.length) {
                manualProspectsMutation.mutate(next);
              }
            }
            if (inboundLeadId) {
              const matched = prospectiveLeads.find(
                (p) => p.source === "inbound" && p.id === inboundLeadId,
              );
              if (matched) {
                void updateProspectCrm(
                  matched,
                  {
                    stage: "pilot_live",
                    notes: matched.notes,
                    contact_name: matched.contact_name,
                    last_contacted_at: new Date().toISOString(),
                    next_follow_up: matched.next_follow_up ?? null,
                  },
                  true,
                );
              }
            }
          }}
        />
      )}
    </main>
  );
}
