#!/usr/bin/env bash
# Google Drive 안에서 개발할 때 node_modules·.next 를 Drive 밖으로 빼는 설정 (맥 터미널에서 1회 실행)
# 사용법: bash scripts/setup-dev.sh
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CACHE_DIR="${DEV_CACHE_DIR:-$HOME/.dev-cache}/$(basename "$PROJECT_DIR")"

echo "프로젝트: $PROJECT_DIR"
echo "캐시 위치: $CACHE_DIR (Drive 밖, 동기화 안 됨)"
mkdir -p "$CACHE_DIR"

link_dir() {
  local name="$1"
  local target="$CACHE_DIR/$name"
  local link="$PROJECT_DIR/$name"
  mkdir -p "$target"

  if [ -L "$link" ]; then
    if [ "$(readlink "$link")" = "$target" ]; then
      echo "✓ $name 이미 연결됨"
      return
    fi
    echo "! $name 링크가 다른 곳을 가리켜요: $(readlink "$link") → 다시 연결"
    rm "$link"
  elif [ -e "$link" ]; then
    # 이미 진짜 폴더가 있으면 캐시로 옮긴다 (Drive에서 빠짐)
    echo "→ 기존 $name 폴더를 캐시로 이동"
    rm -rf "$target"
    mv "$link" "$target"
  fi

  ln -s "$target" "$link"
  echo "✓ $name → $target"
}

link_dir node_modules
link_dir .next

echo
echo "완료. 이제 실행하세요:"
echo "  npm install && bash scripts/setup-dev.sh && npm run dev"
echo "  (npm install·npm ci는 node_modules 링크를 진짜 폴더로 바꾸므로, 설치 뒤에 이 스크립트를 한 번 더 실행)"
