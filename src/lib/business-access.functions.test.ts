import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: (parse: (input: unknown) => unknown) => ({
        handler:
          (handler: (args: { data: unknown; context: unknown }) => unknown) =>
          (args: { data: unknown; context: unknown }) =>
            handler({ ...args, data: parse(args.data) }),
      }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import {
  assignBusinessAdmin,
  listBusinessAdmins,
  removeBusinessAdmin,
} from "./business-access.functions";

const hanviId = "b2351996-881d-4b81-9d0c-0120d4775a0c";
type TestHandler = (args: {
  data: Record<string, string>;
  context: { supabase: { rpc: ReturnType<typeof vi.fn> } };
}) => Promise<unknown>;
const assign = assignBusinessAdmin as unknown as TestHandler;
const list = listBusinessAdmins as unknown as TestHandler;
const remove = removeBusinessAdmin as unknown as TestHandler;

describe("clinic-specific administrator assignments", () => {
  const rpc = vi.fn();
  beforeEach(() => rpc.mockReset());
  it("assigns the entered email only to Hanvi, never to a global role", async () => {
    rpc.mockResolvedValue({ error: null });
    await assign({
      data: { clinicId: hanviId, email: "HANVI.ADMIN@example.com " },
      context: { supabase: { rpc } },
    });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("assign_clinic_admin", {
      _clinic_id: hanviId,
      _email: "hanvi.admin@example.com",
    });
  });
  it("does not allow an ordinary clinic administrator to assign other users", async () => {
    rpc.mockResolvedValue({
      error: { message: "Only site administrators can assign clinic access" },
    });
    await expect(
      assign({
        data: { clinicId: hanviId, email: "someone@example.com" },
        context: { supabase: { rpc } },
      }),
    ).rejects.toThrow("Only site administrators");
  });
  it("requires the assignee to have signed up and confirmed their email", async () => {
    rpc.mockResolvedValue({
      error: { message: "This person must sign up and confirm their email first" },
    });
    await expect(
      assign({
        data: { clinicId: hanviId, email: "unregistered@example.com" },
        context: { supabase: { rpc } },
      }),
    ).rejects.toThrow("confirm their email first");
  });
  it("lists only the requested business's assignments", async () => {
    rpc.mockResolvedValue({
      data: [{ user_id: "clinic-admin", email: "hanvi.admin@example.com" }],
      error: null,
    });
    expect(await list({ data: { clinicId: hanviId }, context: { supabase: { rpc } } })).toEqual([
      { user_id: "clinic-admin", email: "hanvi.admin@example.com" },
    ]);
    expect(rpc).toHaveBeenCalledWith("list_clinic_admins", { _clinic_id: hanviId });
  });
  it("removes only the chosen business assignment", async () => {
    const userId = "034a4840-3885-4ea3-960b-2b59eb91a621";
    rpc.mockResolvedValue({ error: null });
    await remove({ data: { clinicId: hanviId, userId }, context: { supabase: { rpc } } });
    expect(rpc).toHaveBeenCalledWith("remove_clinic_admin", {
      _clinic_id: hanviId,
      _user_id: userId,
    });
  });
});
