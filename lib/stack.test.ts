import { describe, expect, it } from "vitest";
import { STACK, supabaseEnvReady } from "./stack";

describe("init", () => {
  it("lists the stack", () => {
    expect(STACK).toContain("Supabase");
  });

  it("needs both Supabase env values", () => {
    expect(supabaseEnvReady({})).toBe(false);
    expect(supabaseEnvReady({ NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co" })).toBe(false);
    expect(
      supabaseEnvReady({
        NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "k",
      }),
    ).toBe(true);
  });
});
