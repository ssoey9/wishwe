import { createClient } from "@supabase/supabase-js";
import { STACK, supabaseEnvReady } from "@/lib/stack";

// T00의 검증용 페이지. `/`가 내 방이 되면서 여기로 옮겼다(DECISION.md).
export default function InitPage() {
  const ready = supabaseEnvReady(process.env);
  // Constructing the client proves the dependency resolves; no request is sent.
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://localhost:54321",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder",
  );

  return (
    <main className="mx-auto flex w-full max-w-[430px] flex-1 flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold">위시위 init</h1>
      <ul className="flex flex-col gap-2">
        {STACK.map((name) => (
          <li key={name} data-testid="stack-item" className="rounded-lg bg-ink px-4 py-2 text-surface">
            {name}
          </li>
        ))}
      </ul>
      <p data-testid="supabase-status" className="text-sm">
        Supabase client: {typeof client.from === "function" ? "loaded" : "missing"} · env:{" "}
        {ready ? "set" : "not set"}
      </p>
    </main>
  );
}
