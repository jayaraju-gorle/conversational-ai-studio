import { describe, expect, it } from "vitest";
import { oauthReturnPath } from "./oauth-return-path";
describe("OAuth sign-in return boundary", () => {
  it("preserves consent query and fragment", () => {
    expect(oauthReturnPath("/.lovable/oauth/consent?authorization_id=abc#review")).toBe("/.lovable/oauth/consent?authorization_id=abc#review");
  });
  it.each(["//outside.invalid", "/\\outside.invalid", "https://outside.invalid", "/\ninvalid", undefined, "///outside.invalid"])("rejects unsafe return %s", value => {
    expect(oauthReturnPath(value)).toBe("/");
  });
  it("does not decode a valid local path again", () => {
    expect(oauthReturnPath("/auth?next=%2Fplayground")).toBe("/auth?next=%2Fplayground");
  });
});