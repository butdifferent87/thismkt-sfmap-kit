#!/bin/bash
# 성실지 키트 배포 파일 만들기 (오너용)
# 쓰는 법: bash 배포.sh
#  1) .claude/kit/manifest.txt(키트 파일 목록)와 settings.base.json(키트 기본 설정)을 새로 만든다
#  2) dist/ 에 sfmap-kit.zip · versions.json 을 만든다
#  3) GitHub Release로 올리는 명령을 보여 준다(직접 올리지 않는다)
set -e
export LC_ALL=en_US.UTF-8
cd "$(dirname "$0")"
mkdir -p dist
D="kit/thismkt-sfmap-kit"
( cd "$D"
  cp .claude/settings.json .claude/kit/settings.base.json
  { find .claude/kit -type f -not -name '.DS_Store' -not -name manifest.txt
    echo .claude/kit/manifest.txt
    find .claude/skills -type f -path ".claude/skills/fuyu-sfmap-kit-*" -not -name '.DS_Store'
    [ -f '먼저 읽어 주세요.txt' ] && echo '먼저 읽어 주세요.txt'
    find 도구 -maxdepth 1 -type f -name '*.js'
  } | sed 's|^\./||' | LC_ALL=C sort -u > .claude/kit/manifest.txt )
( cd kit && rm -f ../dist/sfmap-kit.zip && zip -qr -X ../dist/sfmap-kit.zip thismkt-sfmap-kit -x '*.DS_Store' )
V=$(plutil -extract version raw -o - "$D/.claude/kit/kit.json")
REPO=$(plutil -extract repo raw -o - "$D/.claude/kit/kit.json")
printf '{"sfmap":"%s"}\n' "$V" > dist/versions.json
awk '/^## /{n++} n==1' "$D/.claude/kit/바뀐점.md" > dist/release-notes.md
echo "만든 것: dist/sfmap-kit.zip(성실지 $V) · dist/versions.json · dist/release-notes.md"
echo "올리기(오너가 직접): gh release create \"v$V\" dist/sfmap-kit.zip dist/versions.json --repo \"$REPO\" --title \"나의 고객 성공과 실패 지도 키트 $V\" --notes-file dist/release-notes.md"
