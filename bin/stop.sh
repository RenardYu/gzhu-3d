#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
RUN_DIR="$PROJECT_DIR/.run"
PID_FILE="$RUN_DIR/vite.pid"
PORT="${PORT:-5173}"

stopped_any=0

kill_pid_safely() {
  local pid="$1"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    kill "$pid" 2>/dev/null || true
    for _ in 1 2 3 4 5; do
      if ! kill -0 "$pid" 2>/dev/null; then
        break
      fi
      sleep 0.2
    done
    if kill -0 "$pid" 2>/dev/null; then
      kill -9 "$pid" 2>/dev/null || true
    fi
    stopped_any=1
  fi
}

# 1. 先按 PID 文件停止之前启动的进程
if [ -f "$PID_FILE" ]; then
  OLD_PID="$(cat "$PID_FILE" 2>/dev/null || true)"
  if [ -n "$OLD_PID" ]; then
    echo "[gzhu_3d] 正在停止历史进程 (PID: $OLD_PID)..."
    kill_pid_safely "$OLD_PID"
  fi
  rm -f "$PID_FILE"
fi

# 2. 兜底检查端口占用，确保端口完全释放
if command -v lsof >/dev/null 2>&1; then
  PORT_PIDS="$(lsof -ti "tcp:${PORT}" 2>/dev/null || true)"
  if [ -n "$PORT_PIDS" ]; then
    echo "[gzhu_3d] 检测到端口 ${PORT} 仍有残留进程，正在清理..."
    for p in $PORT_PIDS; do
      kill_pid_safely "$p"
    done
  fi
fi

if [ "$stopped_any" -eq 1 ]; then
  echo "[gzhu_3d] 已停止之前的服务进程。"
else
  echo "[gzhu_3d] 当前没有正在运行的服务进程。"
fi
