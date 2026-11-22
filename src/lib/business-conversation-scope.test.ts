import { describe, expect, it } from "vitest";
import { businessConversationStart } from "./business-conversation-scope";

describe("assigned clinic transcript isolation", () => {
  it("Hanvi admins can read an explicitly Hanvi conversation", () => {
    expect(
      businessConversationStart({
        directMatch: false,
        activeCode: "HANVI",
        commandIndex: 3,
        clinicCode: "HANVI",
      }),
    ).toBe(4);
  });
  it("Hanvi admins cannot read an Aura conversation", () => {
    expect(
      businessConversationStart({
        directMatch: false,
        activeCode: "AURA",
        commandIndex: 0,
        clinicCode: "HANVI",
      }),
    ).toBeNull();
  });
  it("changing the default to Hanvi does not grant historical unscoped messages", () => {
    expect(
      businessConversationStart({
        directMatch: false,
        activeCode: null,
        commandIndex: -1,
        clinicCode: "HANVI",
      }),
    ).toBeNull();
  });
  it("direct Hanvi conversations remain scoped to Hanvi", () => {
    expect(
      businessConversationStart({
        directMatch: true,
        activeCode: null,
        commandIndex: -1,
        clinicCode: "HANVI",
      }),
    ).toBe(0);
  });
  it("a direct conversation switched to Aura cannot leak into Hanvi", () => {
    expect(
      businessConversationStart({
        directMatch: true,
        activeCode: "AURA",
        commandIndex: 2,
        clinicCode: "HANVI",
      }),
    ).toBeNull();
  });
});
