export const STACK = [
  "Next.js App Router",
  "TypeScript",
  "Tailwind CSS",
  "Supabase",
  "Vitest",
  "Playwright",
] as const;

type Env = Record<string, string | undefined>;

export function supabaseEnvReady(env: Env): boolean {
  return Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
