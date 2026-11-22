import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  writes: [] as { table: string; value: Record<string, unknown> }[],
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      update: (value: Record<string, unknown>) => {
        mocks.writes.push({ table, value });
        return { eq: vi.fn().mockResolvedValue({ error: null }) };
      },
    }),
  },
}));
import { saveClinic } from "./clinic-store";
import { emptyClinic } from "./clinic";

describe("shared clinic edits preserve ownership", () => {
  beforeEach(() => {
    mocks.writes.length = 0;
  });
  async function editHanvi() {
    await saveClinic(
      "assigned-hanvi-admin",
      { ...emptyClinic(), name: "Hanvi Dental" },
      { id: "hanvi", kb_id: "hanvi-guide", scenario_id: "hanvi-scenario" },
    );
  }
  it("does not transfer the business to the administrator who edits it", async () => {
    await editHanvi();
    const clinic = mocks.writes.find((write) => write.table === "clinics");
    expect(clinic).toBeDefined();
    expect(clinic?.value).not.toHaveProperty("owner_id");
    expect(clinic?.value["name"]).toBe("Hanvi Dental");
  });
  it("does not transfer the linked knowledge to the editing administrator", async () => {
    await editHanvi();
    const guide = mocks.writes.find((write) => write.table === "knowledge_bases");
    expect(guide).toBeDefined();
    expect(guide?.value).not.toHaveProperty("user_id");
  });
  it("does not transfer the linked instructions to the editing administrator", async () => {
    await editHanvi();
    const scenario = mocks.writes.find((write) => write.table === "custom_scenarios");
    expect(scenario).toBeDefined();
    expect(scenario?.value).not.toHaveProperty("user_id");
  });
});
