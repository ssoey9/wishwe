// task·FR의 verification용. 이름이 패턴에 맞는 Vitest 테스트만 돌리고,
// 통과한 테스트가 0개면 실패로 끝낸다(vitest -t 는 맞는 테스트가 없어도 exit 0이다).
// 사용: node scripts/verify.mjs "FR-(07|08|09)"
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const pattern = process.argv[2];
if (!pattern) {
  console.error('패턴이 필요하다. 예: node scripts/verify.mjs "FR-08"');
  process.exit(2);
}

const dir = mkdtempSync(join(tmpdir(), "verify-"));
const out = join(dir, "result.json");
const run = spawnSync(
  process.execPath,
  ["node_modules/vitest/vitest.mjs", "run", "-t", pattern, "--reporter=default", "--reporter=json", `--outputFile.json=${out}`],
  { stdio: "inherit" },
);

let passed = 0;
try {
  passed = JSON.parse(readFileSync(out, "utf8")).numPassedTests;
} catch {
  console.error("verify: Vitest 결과 파일을 읽지 못했다.");
}
rmSync(dir, { recursive: true, force: true });

if (run.status !== 0) {
  console.error(`verify: 실패 (${pattern})`);
  process.exit(run.status ?? 1);
}
if (passed === 0) {
  console.error(`verify: 실패. 이름에 ${pattern} 이(가) 들어간 테스트가 하나도 통과하지 않았다.`);
  process.exit(1);
}
console.log(`verify: 통과 (${pattern}, ${passed}개)`);
