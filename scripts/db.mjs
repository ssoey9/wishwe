// Supabase 클라우드 DB에 supabase/migrations/ 의 SQL을 적용한다.
// 접속 주소는 .env.local의 SUPABASE_DB_URL에서 읽고, 화면에는 출력하지 않는다.
//
//   node scripts/db.mjs list              적용된 것과 안 된 것을 보여 준다
//   node scripts/db.mjs push --dry-run    적용될 파일만 보여 준다 (DB는 바뀌지 않는다)
//   node scripts/db.mjs push              아직 적용되지 않은 파일을 번호순으로 적용한다
//   node scripts/db.mjs applied 0001      이미 손으로 실행한 파일을 "적용됨"으로 표시만 한다
//
// DB를 비우거나 되돌리는 명령은 일부러 넣지 않았다.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const [cmd, ...rest] = process.argv.slice(2);

const commands = {
  list: () => ["migration", "list"],
  push: () => ["db", "push", "--yes", ...(rest.includes("--dry-run") ? ["--dry-run"] : [])],
  applied: () => {
    if (!/^\d+$/.test(rest[0] ?? "")) return null;
    return ["migration", "repair", "--status", "applied", rest[0], "--yes"];
  },
};
const args = commands[cmd]?.();
if (!args) {
  console.error("사용: node scripts/db.mjs list | push [--dry-run] | applied <번호>");
  process.exit(2);
}

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL이 .env.local에 없다. Supabase 대시보드의 Connect에서 Session pooler 주소를 복사해 넣는다.");
  process.exit(2);
}

const run = spawnSync(process.execPath, ["node_modules/supabase/dist/supabase.js", ...args, `--remote=${url}`], {
  encoding: "utf8",
});

// 접속 주소와 비밀번호가 출력에 섞여 나오지 않게 가린다.
const secrets = [url];
try {
  const { password } = new URL(url);
  if (password) secrets.push(password, decodeURIComponent(password));
} catch {
  // 주소 형식이 잘못됐으면 CLI의 오류 메시지를 그대로 보여 준다(주소 전체는 위에서 가린다).
}
const hide = (text) => secrets.reduce((t, s) => t.split(s).join("[숨김]"), text ?? "");
process.stdout.write(hide(run.stdout));
process.stderr.write(hide(run.stderr));
if (run.error) console.error("실행 실패:", hide(run.error.message));
process.exit(run.status ?? 1);
