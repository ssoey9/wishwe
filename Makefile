# make check: 품질 기준(SPEC 12)의 다섯 명령을 순서대로 돌린다. 내용은 package.json의 check 스크립트에 있다.
.PHONY: check
check:
	npm run check
