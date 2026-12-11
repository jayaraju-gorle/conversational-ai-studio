import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Building2, CheckCircle2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitClinicClaimFn } from "@/lib/clinic-claim.functions";

export function ClaimBusinessModal({
  clinicIdOrSlug,
  clinicName,
  clinicPhone,
  initialStatus,
  onSubmitted,
}: {
  clinicIdOrSlug: string;
  clinicName: string;
  clinicPhone?: string | undefined;
  initialStatus: "unclaimed" | "pending";
  onSubmitted?: (() => void) | undefined;
}) {
  const submitClaim = useServerFn(submitClinicClaimFn);
  const [open, setOpen] = useState(false);
  const [requestType, setRequestType] = useState<"claim" | "update_or_remove">("claim");
  const [claimantName, setClaimantName] = useState("");
  const [role, setRole] = useState("Owner / Doctor");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimantName.trim() || !phone.trim()) {
      toast.error("Please fill in your name and phone number.");
      return;
    }
    setSubmitting(true);
    try {
      await submitClaim({
        data: {
          clinicIdOrSlug,
          claimantName: claimantName.trim(),
          role: role.trim() || "Owner / Manager",
          email: email.trim() || undefined,
          phone: phone.trim(),
          note: note.trim() || undefined,
          requestType,
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      });
      setSubmitted(true);
      onSubmitted?.();
      toast.success("Request submitted — we'll verify and reach out shortly.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit your request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSubmitted(false);
      }}
    >
      <DialogTrigger asChild>
        <Button variant={initialStatus === "pending" ? "outline" : "default"} size="sm">
          <Building2 className="h-4 w-4" />
          {initialStatus === "pending" ? "Claim under review" : "Claim this business"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {requestType === "claim" ? `Claim ${clinicName}` : `Update or remove ${clinicName}`}
          </DialogTitle>
          <DialogDescription>
            {requestType === "claim"
              ? "Verify your role to unlock your clinic's backend appointments portal, edit timings, doctors, fees, and manage patient inquiries directly."
              : "Let us know what information should be corrected or if you'd like this public listing removed."}
          </DialogDescription>
        </DialogHeader>

        {submitted ? (
          <div className="space-y-4 py-4 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </span>
            <div className="space-y-1">
              <p className="font-semibold text-foreground">
                {requestType === "claim" ? "Claim request received" : "Listing request received"}
              </p>
              <p className="text-sm text-muted-foreground">
                {requestType === "claim"
                  ? `We'll verify your details for ${clinicName} and share your dedicated Clinic Admin Portal link via WhatsApp${email.trim() ? " or email" : ""} once approved.`
                  : `Thank you. Our team will review your request for ${clinicName} promptly.`}
              </p>
            </div>
            <Button onClick={() => setOpen(false)}>Done</Button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/30 p-1">
              <button
                type="button"
                onClick={() => setRequestType("claim")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  requestType === "claim"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Claim &amp; manage portal
              </button>
              <button
                type="button"
                onClick={() => setRequestType("update_or_remove")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  requestType === "update_or_remove"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Update / remove listing
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="claim-name">Your full name</Label>
                <Input
                  id="claim-name"
                  required
                  value={claimantName}
                  onChange={(e) => setClaimantName(e.target.value)}
                  placeholder="Dr. Ananya Sharma"
                  maxLength={120}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="claim-role">Role at clinic</Label>
                <Input
                  id="claim-role"
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Owner / Doctor / Manager"
                  maxLength={80}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="claim-phone">Clinic phone / WhatsApp</Label>
                <Input
                  id="claim-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={clinicPhone || "+91 98765 43210"}
                  maxLength={40}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="claim-email">Work email (optional)</Label>
                <Input
                  id="claim-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@yourclinic.com"
                  maxLength={254}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="claim-note">
                {requestType === "claim"
                  ? "Verification details (optional)"
                  : "What would you like updated or removed?"}
              </Label>
              <Textarea
                id="claim-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  requestType === "claim"
                    ? "Any quick detail to help verify ownership (e.g. matching clinic number or official website)…"
                    : "Share updated timings, fees, or request removal of this listing…"
                }
                rows={3}
                maxLength={1000}
              />
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-border bg-card/60 p-3 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                To protect patient appointment privacy, every claim is manually verified by our team
                before admin portal access is issued.
              </span>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting} loadingLabel="Submitting…">
                {requestType === "claim" ? "Submit claim request" : "Send request"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
