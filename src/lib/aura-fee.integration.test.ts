import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Opt-in verification against a fresh authenticated staging read, not a fixture.
const recordPath = process.env["AURA_STAGING_RECORD_PATH"];
describe.skipIf(!recordPath)("Aura staging consultation fee", () => {
  it("keeps Dr. Anika Rao at the confirmed ₹600 in clinic details and guide", () => {
    if (!recordPath) throw new Error("A fresh staging record is required");
    const record = JSON.parse(readFileSync(recordPath, "utf8")) as {
      doctors: { name: string; fee: string }[];
      content: string;
    };
    expect(record.doctors.find((doctor) => doctor.name === "Dr. Anika Rao")?.fee).toBe("₹600");
    expect(record.content).toMatch(/Dr\. Anika Rao[^\n]*Fee: ₹600\./);
  });
});