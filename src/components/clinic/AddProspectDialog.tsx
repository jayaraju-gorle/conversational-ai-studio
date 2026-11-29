import { useState } from "react";
import { UserPlus } from "lucide-react";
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
import { VoiceNoteInput } from "@/components/clinic/VoiceNoteInput";
import { LEAD_STAGES, type LeadStage, type ProspectiveLead } from "@/lib/business-crm";
import { cn } from "@/lib/utils";

export function AddProspectDialog({
  saving,
  onAdd,
}: {
  saving: boolean;
  onAdd: (prospect: ProspectiveLead) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [stage, setStage] = useState<LeadStage>("new");
  const [initialNote, setInitialNote] = useState("");
  const [usedVoice, setUsedVoice] = useState(false);

  const reset = () => {
    setBusinessName("");
    setContactName("");
    setPhone("");
    setEmail("");
    setAddress("");
    setStage("new");
    setInitialNote("");
    setUsedVoice(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) {
      toast.error("Enter a business or clinic name.");
      return;
    }
    const now = new Date().toISOString();
    const prospect: ProspectiveLead = {
      id: crypto.randomUUID(),
      business_name: businessName.trim(),
      ...(contactName.trim() ? { contact_name: contactName.trim() } : {}),
      phone: phone.trim(),
      ...(email.trim() ? { email: email.trim() } : {}),
      ...(address.trim() ? { address: address.trim() } : {}),
      source: "manual",
      stage,
      notes: initialNote.trim()
        ? [
            {
              id: crypto.randomUUID(),
              text: initialNote.trim(),
              source: usedVoice ? "voice" : "typed",
              created_at: now,
            },
          ]
        : [],
      last_contacted_at: null,
      next_follow_up: null,
      created_at: now,
      updated_at: now,
    };

    await onAdd(prospect);
    reset();
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <UserPlus className="h-4 w-4" />
          Add prospect
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add prospective lead</DialogTitle>
          <DialogDescription>
            Track a prospective clinic or business in your CRM pipeline before setting up their full
            assistant profile.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="prospect-business-name">Business / Clinic name *</Label>
            <Input
              id="prospect-business-name"
              required
              placeholder="e.g. Apex Dental Care"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prospect-contact-name">Contact person</Label>
              <Input
                id="prospect-contact-name"
                placeholder="e.g. Dr. Priya Sharma"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prospect-phone">Phone / WhatsApp</Label>
              <Input
                id="prospect-phone"
                type="tel"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prospect-email">Email</Label>
              <Input
                id="prospect-email"
                type="email"
                placeholder="owner@clinic.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prospect-address">City / Area</Label>
              <Input
                id="prospect-address"
                placeholder="e.g. Kondapur, Hyderabad"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Initial stage</Label>
            <div className="flex flex-wrap gap-1.5">
              {LEAD_STAGES.map((s) => {
                const active = stage === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStage(s.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all",
                      active
                        ? `${s.badgeClass} ring-2 ring-primary/50`
                        : "border border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full", s.dotClass)} />
                    {s.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Initial note (optional — type or dictate)</Label>
            <VoiceNoteInput
              value={initialNote}
              onChange={setInitialNote}
              onVoiceUsed={() => setUsedVoice(true)}
              rows={2}
              disabled={saving}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving} loadingLabel="Adding…">
              Add to CRM
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
