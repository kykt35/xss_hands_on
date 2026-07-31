#!/usr/bin/env bash
set -euo pipefail

PORT="${1:-8080}"
ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "XSS ハンズオンを起動します"
echo "ブラウザで次を開いてください: http://localhost:${PORT}"
echo "停止するには Ctrl+C を押してください"
echo

cd "$ROOT"

if command -v lsof >/dev/null 2>&1 && lsof -nP -iTCP:"${PORT}" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "ポート ${PORT} は既に使用中です。別プロセスのサーバーを Ctrl+C で止めるか、./start.sh 8081 のように別ポートを指定してください。" >&2
  exit 1
fi

if command -v python3 >/dev/null 2>&1; then
  exec python3 -m http.server "$PORT"
fi

if command -v python >/dev/null 2>&1; then
  exec python -m SimpleHTTPServer "$PORT" 2>/dev/null || python -m http.server "$PORT"
fi

echo "Python が見つかりません。Node.js がある場合は npx serve . を試してください。" >&2
exit 1
