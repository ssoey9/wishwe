#!/usr/bin/env bash
# 세션 시작 루틴 (clock in). 프로젝트 폴더에서 `bash init.sh`로 돌린다.
#   1. PROGRESS.md  현재 상태
#   2. DECISION.md  중요한 결정 (번호·결정·상태만 뽑아 보여 준다. 전체는 파일을 읽는다)
#   3. make check   저장소가 일관된 상태인지 (make가 없으면 npm run check)
#   4. PROGRESS.md의 "다음 step"부터 이어서 한다 (이 출력을 읽은 에이전트가 한다)
cd "$(dirname "$0")" || exit 1

echo "===== 1. PROGRESS.md ====="
cat PROGRESS.md

echo
echo "===== 2. DECISION.md (번호 · 결정 · 상태) ====="
grep -E '^## DEC-|^- \*\*(Decision|Status)\*\*' DECISION.md

echo
echo "===== 3. make check ====="
echo "커밋되지 않은 변경: $(git status --short | wc -l)개"
if command -v make >/dev/null 2>&1; then
  make check
else
  npm run check
fi
status=$?

echo
if [ "$status" -eq 0 ]; then
  echo "===== 4. check 통과. PROGRESS.md의 \"다음 step\"부터 이어서 한다. ====="
else
  echo "===== check 실패 (exit $status). 이어서 하기 전에 위의 실패부터 확인한다. ====="
fi
exit "$status"
