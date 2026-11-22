import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  assignBusinessAdmin,
  listBusinessAdmins,
  removeBusinessAdmin,
} from "@/lib/business-access.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoadingIndicator } from "@/components/LoadingIndicator";

export function BusinessAdmins({ clinicId }: { clinicId: string }) {
  const [email, setEmail] = useState("");
  const queryClient = useQueryClient();
  const list = useServerFn(listBusinessAdmins);
  const assign = useServerFn(assignBusinessAdmin);
  const remove = useServerFn(removeBusinessAdmin);
  const key = ["business-admins", clinicId];
  const admins = useQuery({ queryKey: key, queryFn: () => list({ data: { clinicId } }) });
  const mutation = useMutation({
    mutationFn: async (userId: string | null) =>
      userId ? remove({ data: { clinicId, userId } }) : assign({ data: { clinicId, email } }),
    onSuccess: async (_, userId) => {
      if (!userId) setEmail("");
      await queryClient.invalidateQueries({ queryKey: key });
      toast.success(userId ? "Clinic access removed." : "Clinic administrator assigned.");
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Couldn't update clinic access."),
  });
  return (
    <section
      className="space-y-3 border-t border-border pt-5"
      aria-labelledby="business-admins-heading"
    >
      <h2 id="business-admins-heading" className="font-semibold">
        Clinic administrators
      </h2>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate(null);
        }}
      >
        <div className="min-w-0 flex-1 space-y-1.5 sm:max-w-sm">
          <Label htmlFor="clinic-admin-email">Registered email</Label>
          <Input
            id="clinic-admin-email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <Button
          type="submit"
          loading={mutation.isPending && mutation.variables === null}
          disabled={mutation.isPending}
          loadingLabel="Assigning…"
        >
          <UserPlus className="h-4 w-4" /> Assign admin
        </Button>
      </form>
      {admins.isLoading && <LoadingIndicator label="Loading administrators…" />}
      {admins.isError && <p className="text-sm text-destructive">Couldn't load administrators.</p>}
      {admins.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">No clinic administrators assigned.</p>
      )}
      <ul className="divide-y divide-border">
        {admins.data?.map((admin) => (
          <li key={admin.user_id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 break-all text-sm">{admin.email}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title={`Remove clinic access for ${admin.email}`}
              aria-label={`Remove clinic access for ${admin.email}`}
              disabled={mutation.isPending}
              onClick={() => {
                if (window.confirm(`Remove clinic access for ${admin.email}?`))
                  mutation.mutate(admin.user_id);
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
