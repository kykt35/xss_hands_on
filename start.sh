#!/usr/bin/env bash
set -euo pipefail

PORT="${1:-8080}"
ROOT="$(cd "$(dirname "$0")" && pwd)"

cd "$ROOT"

if command -v lsof >/dev/null 2>&1 && lsof -nP -iTCP:"${PORT}" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "ポート ${PORT} は既に使用中です。別プロセスのサーバーを Ctrl+C で止めるか、./start.sh 8081 のように別ポートを指定してください。" >&2
  exit 1
fi

if command -v python3 >/dev/null 2>&1; then
  exec python3 "$ROOT/server.py" "$PORT"
fi

echo "Python3 が見つかりません。Python3 をインストールしてから ./start.sh を実行してください。" >&2
exit 1
