#!/bin/bash
# 키트 업데이트 (후유 키트 공통)
# 쓰는 법 (이 폴더 맨 위에서):
#   bash .claude/kit/update.sh check   → 새 버전이 있는지만 본다. 키트는 바꾸지 않는다.
#                                        첫걸음 매뉴얼이 새로 바뀌었으면 「매뉴얼 새 버전」 한 줄도 보여 주고,
#                                        알려 준 버전을 .claude/매뉴얼_본버전.txt 에 적어 둔다(같은 걸 두 번 알리지 않으려고).
#   bash .claude/kit/update.sh apply   → 새 버전을 받아 「키트 파일」만 바꿔 끼운다.
#
# 지키는 것
# - 받는 곳은 .claude/kit/kit.json 의 repo 하나뿐이다(GitHub Release의 최신 버전). 다른 주소에서는 받지 않는다.
# - 바꾸는 건 키트 파일 목록(.claude/kit/manifest.txt)에 적힌 파일과, 대표님이 손대지 않은 .claude/settings.json 뿐이다.
#   대표님 자료(CLAUDE.md, 진행상황.md, 결정기록.md, 원문·인용·지도, 브랜드보이스, 업무지도, 오늘 판 데이터, 직원 스킬 등)는 건드리지 않는다.
# - 지우지 않는다. 바꾸기 전 파일은 백업/업데이트_<시각>/이전/ 에 복사해 두고, 없어진 키트 파일도 그리로 옮긴다.
# - 중간에 실패하면 이전 파일로 되돌린다.
# 맥 기본 도구(bash·curl·ditto·plutil·cmp·cp·mv)만 쓴다.
# 스크립트 전체를 { } 로 감싼다: 업데이트 중에 이 파일 자신이 새 것으로 바뀌어도, bash가 미리 다 읽어 둔 내용으로 끝까지 돈다.
{
export LC_ALL=en_US.UTF-8
cd "$(dirname "$0")/../.." || { echo "실패: 키트 폴더를 못 찾았어요"; exit 1; }
ROOT="$PWD"
KITJSON=".claude/kit/kit.json"
MODE="${1:-check}"

jget() { plutil -extract "$2" raw -o - "$1" 2>/dev/null; }
# 1.10 > 1.9 처럼 점으로 나눈 숫자를 비교. $1 > $2 이면 0(참)
newer() {
  local IFS=.; local a=($1) b=($2) i
  for ((i=0; i<${#a[@]} || i<${#b[@]}; i++)); do
    local x=$((10#${a[i]:-0})) y=$((10#${b[i]:-0}))
    ((x>y)) && return 0; ((x<y)) && return 1
  done; return 1
}

[ -f "$KITJSON" ] || { echo "실패: $KITJSON 이 없어요"; exit 1; }
KIT=$(jget "$KITJSON" kit); VER=$(jget "$KITJSON" version); REPO=$(jget "$KITJSON" repo); ASSET=$(jget "$KITJSON" asset)
PF=$(jget "$KITJSON" progress_format); PF=${PF:-1}
case "$KIT" in system|sfmap) ;; *) echo "실패: kit.json의 kit 값이 이상해요"; exit 1;; esac

# 첫걸음 매뉴얼 새 버전 알림(check 때만). 묻지 않고 한 줄만 보여 준다. 실패해도 조용히 넘어간다.
manual_check() {
  local MURL MVER SEEN MJSON MLATEST MCHG SEENF=".claude/매뉴얼_본버전.txt"
  MURL=$(jget "$KITJSON" manual_url); MVER=$(jget "$KITJSON" manual_version)
  [[ "$MURL" =~ ^https://[A-Za-z0-9-]+\.github\.io/[A-Za-z0-9._-]+/$ ]] || return 0
  [[ "$MVER" =~ ^[0-9]+(\.[0-9]+)*$ ]] || MVER=0
  SEEN=""; [ -f "$SEENF" ] && SEEN=$(head -c 20 "$SEENF" | tr -cd '0-9.')
  [[ "$SEEN" =~ ^[0-9]+(\.[0-9]+)*$ ]] && newer "$SEEN" "$MVER" && MVER="$SEEN"
  MJSON=$(curl -fsSL --max-time 10 "${MURL}version.json" 2>/dev/null) || return 0
  MLATEST=$(printf '%s' "$MJSON" | plutil -extract version raw -o - - 2>/dev/null)
  [[ "$MLATEST" =~ ^[0-9]+(\.[0-9]+)*$ ]] || return 0
  newer "$MLATEST" "$MVER" || return 0
  MCHG=$(printf '%s' "$MJSON" | plutil -extract changes raw -o - - 2>/dev/null | tr -d '\000-\037' | cut -c1-200)
  echo "매뉴얼 새 버전: $MLATEST · ${MCHG:-바뀐 점은 매뉴얼 맨 위에 있어요} · $MURL"
  printf '%s\n' "$MLATEST" > "$SEENF" 2>/dev/null
  return 0
}
[ "${1:-check}" = check ] && manual_check
if ! [[ "$REPO" =~ ^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$ ]] || [[ "$REPO" == *"<"* ]]; then
  echo "꺼짐: 업데이트 주소가 아직 정해지지 않았어요"; exit 0; fi
if ! [[ "$ASSET" =~ ^[a-z0-9-]+\.zip$ ]]; then echo "실패: kit.json의 asset 값이 이상해요"; exit 1; fi
BASE="https://github.com/$REPO/releases/latest/download"

# 최신 버전 번호
REMOTE_JSON=$(curl -fsSL --max-time 15 "$BASE/versions.json" 2>/dev/null) || { echo "확인 못 함: 인터넷이 안 되거나 저장소에 닿지 않아요"; exit 0; }
LATEST=$(printf '%s' "$REMOTE_JSON" | plutil -extract "$KIT" raw -o - - 2>/dev/null)
[[ "$LATEST" =~ ^[0-9]+(\.[0-9]+)*$ ]] || { echo "확인 못 함: 최신 버전 정보를 읽지 못했어요"; exit 0; }

if [ "$MODE" = check ]; then
  if newer "$LATEST" "$VER"; then echo "새 버전 있음: 지금 $VER → 최신 $LATEST"; else echo "최신이에요: $VER"; fi
  exit 0
fi
[ "$MODE" = apply ] || { echo "쓰는 법: bash .claude/kit/update.sh check | apply"; exit 1; }
newer "$LATEST" "$VER" || { echo "최신이에요: $VER (바꿀 것 없음)"; exit 0; }

# ── 받기 ─────────────────────────────────────────────
TS=$(date +%Y%m%d_%H%M%S)
WORK="백업/업데이트_$TS"; OLD="$WORK/이전"; NEWD="$WORK/받은파일"
mkdir -p "$OLD" "$NEWD" || { echo "실패: 백업 폴더를 못 만들었어요"; exit 1; }
curl -fsSL --max-time 120 -o "$NEWD/$ASSET" "$BASE/$ASSET" || { echo "실패: 새 버전을 받지 못했어요. 지금 버전 그대로예요"; exit 1; }
ditto -x -k "$NEWD/$ASSET" "$NEWD/풀기" || { echo "실패: 받은 파일을 풀지 못했어요. 지금 버전 그대로예요"; exit 1; }
SRC=$(find "$NEWD/풀기" -mindepth 2 -maxdepth 4 -path '*/.claude/kit/kit.json' -print -quit)
[ -n "$SRC" ] || { echo "실패: 받은 파일 안에 키트가 없어요. 지금 버전 그대로예요"; exit 1; }
SRC="${SRC%/.claude/kit/kit.json}"
# 받은 키트 검사: 같은 키트·같은 저장소·바로가기 파일 없음
[ "$(jget "$SRC/$KITJSON" kit)" = "$KIT" ] || { echo "실패: 다른 키트 파일이에요. 지금 버전 그대로예요"; exit 1; }
[ "$(jget "$SRC/$KITJSON" repo)" = "$REPO" ] || { echo "실패: 받는 주소가 바뀐 파일이에요. 안전을 위해 바꾸지 않았어요"; exit 1; }
NEWVER=$(jget "$SRC/$KITJSON" version); NEWPF=$(jget "$SRC/$KITJSON" progress_format); NEWPF=${NEWPF:-1}
[ -z "$(find "$SRC" -type l -print -quit)" ] || { echo "실패: 받은 파일에 바로가기가 있어요. 안전을 위해 바꾸지 않았어요"; exit 1; }
[ -f "$SRC/.claude/kit/manifest.txt" ] || { echo "실패: 받은 키트에 파일 목록이 없어요. 지금 버전 그대로예요"; exit 1; }

# 키트 파일로 바꿔도 되는 자리인지(대표님 자료는 절대 아님)
allowed() {
  local p="$1"
  case "$p" in ""|/*|*..*|*'\'*) return 1;; esac
  case "$p" in
    CLAUDE.md|진행상황.md|결정기록.md|브랜드보이스*|업무지도.md|오늘판*|비교_*|첫출근.md|.claude/settings.json|.claude/settings.local.json) return 1;;
    원문/*|인용/*|지도/*|백업/*|직원결과/*|꺼둔_직원/*|도구/받은자료/*|도구/yt-dlp) return 1;;
  esac
  case "$KIT" in
    system) case "$p" in .claude/kit/*|.claude/skills/fuyu-system-kit-*/*|"먼저 읽어 주세요.txt"|*_클로드코드_첫걸음_*.html) return 0;; esac;;
    sfmap)  case "$p" in .claude/kit/*|.claude/skills/fuyu-sfmap-kit-*/*|도구/*.js|"먼저 읽어 주세요.txt") return 0;; esac;;
  esac
  return 1
}
NEWLIST=$(grep -v '^[[:space:]]*$' "$SRC/.claude/kit/manifest.txt")
OLDLIST=""; [ -f .claude/kit/manifest.txt ] && OLDLIST=$(grep -v '^[[:space:]]*$' .claude/kit/manifest.txt)
while IFS= read -r p; do
  allowed "$p" || { echo "실패: 받은 목록에 바꾸면 안 되는 자리($p)가 있어요. 안전을 위해 바꾸지 않았어요"; exit 1; }
  [ -f "$SRC/$p" ] || { echo "실패: 받은 키트에 $p 가 없어요. 지금 버전 그대로예요"; exit 1; }
done <<< "$NEWLIST"

# ── 바꿔 끼우기 ──────────────────────────────────────
DONE_LOG="$WORK/한일.txt"; : > "$DONE_LOG"
rollback() {
  echo "되돌리는 중…"
  tac_lines() { awk '{a[NR]=$0} END{for(i=NR;i>0;i--) print a[i]}' "$DONE_LOG"; }
  tac_lines | while IFS=$'\t' read -r act p; do
    case "$act" in
      copied) if [ -f "$OLD/$p" ]; then cp -p "$OLD/$p" "$p"; else mkdir -p "$WORK/되돌리며뺀/$(dirname "$p")"; mv -f "$p" "$WORK/되돌리며뺀/$p"; fi;;
      moved)  mkdir -p "$(dirname "$p")"; cp -p "$OLD/$p" "$p";;
      settings) cp -p "$OLD/.claude/settings.json" .claude/settings.json;;
    esac
  done
  echo "실패: 업데이트를 못 해서 원래대로 되돌렸어요(버전 $VER 그대로). 받은 파일은 $WORK 에 있어요"
  exit 1
}
backup_one() { [ -f "$1" ] && { mkdir -p "$OLD/$(dirname "$1")" && cp -p "$1" "$OLD/$1" || return 1; }; return 0; }

# 1) 새 목록의 파일 넣기 (kit.json은 맨 마지막)
while IFS= read -r p; do
  [ "$p" = "$KITJSON" ] && continue
  backup_one "$p" || rollback
  mkdir -p "$(dirname "$p")" && cp -p "$SRC/$p" "$p" || rollback
  printf 'copied\t%s\n' "$p" >> "$DONE_LOG"
done <<< "$NEWLIST"
# 2) 옛 목록에만 있던 키트 파일은 지우지 않고 백업으로 옮기기
while IFS= read -r p; do
  [ -n "$p" ] || continue
  printf '%s\n' "$NEWLIST" | grep -qxF "$p" && continue
  allowed "$p" || continue
  [ -f "$p" ] || continue
  backup_one "$p" || rollback
  mv -f "$p" "$WORK/뺀파일_$(printf '%s' "$p" | tr '/' '_')" || rollback
  printf 'moved\t%s\n' "$p" >> "$DONE_LOG"
done <<< "$OLDLIST"
# 3) 설정 파일: 대표님이 손대지 않았을 때만(지난 키트 설정과 똑같을 때만) 새 것으로
SETNOTE=""
if [ -f "$SRC/.claude/settings.json" ]; then
  if [ ! -f .claude/settings.json ] || { [ -f "$OLD/.claude/kit/settings.base.json" ] && cmp -s .claude/settings.json "$OLD/.claude/kit/settings.base.json"; }; then
    if ! cmp -s .claude/settings.json "$SRC/.claude/settings.json" 2>/dev/null; then
      backup_one .claude/settings.json || rollback
      cp -p "$SRC/.claude/settings.json" .claude/settings.json || rollback
      printf 'settings\t-\n' >> "$DONE_LOG"; SETNOTE="설정 파일도 새 것으로 바꿨어요."
    fi
  elif ! cmp -s .claude/settings.json "$SRC/.claude/settings.json"; then
    SETNOTE="설정 파일(.claude/settings.json)은 바뀐 적이 있어서 그대로 뒀어요. 새 설정은 $NEWD 안에 있어요."
  fi
fi
# 4) 마지막으로 버전 표시
backup_one "$KITJSON" || rollback
cp -p "$SRC/$KITJSON" "$KITJSON" || rollback
printf 'copied\t%s\n' "$KITJSON" >> "$DONE_LOG"

echo "완료: $VER → $NEWVER 로 바꿨어요. 대표님 자료는 그대로예요. 바꾸기 전 파일: $OLD"
[ -n "$SETNOTE" ] && echo "$SETNOTE"
if newer "$NEWPF" "$PF"; then
  echo "진행상황 형식 바뀜: $PF → $NEWPF. .claude/kit/옮겨적기.md 대로 진행상황.md를 옮겨 적어야 해요"
fi
[ -f .claude/kit/바뀐점.md ] && { echo "--- 바뀐 점 ---"; awk '/^## /{n++} n==1' .claude/kit/바뀐점.md; }
exit 0
}
