import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { CRM_INBOUND_META_SETTING_KEY, parseInboundLeadMetaMap } from "@/lib/business-crm";
import {
  ADMIN_NOTIFICATIONS_QUERY_KEY,
  buildAdminNotificationsSummary,
  EMPTY_ADMIN_NOTIFICATIONS,
  type ActionableLeadItem,
  type AdminNotificationsSummary,
} from "@/lib/admin-notifications";

export function useAdminNotifications(enabled: boolean) {
  const query = useQuery<AdminNotificationsSummary>({
    queryKey: ADMIN_NOTIFICATIONS_QUERY_KEY,
    enabled,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
    queryFn: async () => {
      const [clinicsRes, leadsRes, metaRes] = await Promise.all([
        supabase
          .from("clinics")
          .select("id,name,phone,address,test_code,call_settings")
          .order("updated_at", { ascending: false }),
        supabase
          .from("leads")
          .select("id,name,email,phone,company,interest,status,created_at")
          .eq("status", "new")
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("app_settings")
          .select("value")
          .eq("key", CRM_INBOUND_META_SETTING_KEY)
          .maybeSingle(),
      ]);

      if (clinicsRes.error) throw clinicsRes.error;
      if (leadsRes.error) throw leadsRes.error;
      if (metaRes.error) throw metaRes.error;

      return buildAdminNotificationsSummary({
        clinics: clinicsRes.data ?? [],
        leads: (leadsRes.data ?? []) as ActionableLeadItem[],
        inboundMetaMap: parseInboundLeadMetaMap(metaRes.data?.value),
      });
    },
  });

  return {
    ...query,
    summary: query.data ?? EMPTY_ADMIN_NOTIFICATIONS,
  };
}
