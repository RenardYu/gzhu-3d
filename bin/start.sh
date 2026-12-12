#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
RUN_DIR="$PROJECT_DIR/.run"
PID_FILE="$RUN_DIR/vite.pid"
LOG_FILE="$RUN_DIR/vite.log"
PORT="${PORT:-5173}"

# 自动补充 macOS 常见 Node / nvm / fnm / volta 路径
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.volta/bin:$HOME/.fnm/current/bin:$PATH"
if [ -d "$HOME/.nvm/versions/node" ]; then
  LATEST_NVM="$(ls -1 "$HOME/.nvm/versions/node" 2>/dev/null | sort -V | tail -n 1 || true)"
  if [ -n "$LATEST_NVM" ]; then
    export PATH="$HOME/.nvm/versions/node/$LATEST_NVM/bin:$PATH"
  fi
fi

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "[gzhu_3d] 错误：未找到 node 或 npm，请先安装 Node.js (>= 18)。"
  exit 1
fi

mkdir -p "$RUN_DIR"

# 每次启动前先杀掉之前的进程
"$SCRIPT_DIR/stop.sh"

cd "$PROJECT_DIR"

# 首次运行自动安装依赖
if [ ! -d "$PROJECT_DIR/node_modules" ]; then
  echo "[gzhu_3d] 首次启动，正在安装依赖 (npm install)..."
  npm install
fi

echo "[gzhu_3d] 正在启动广州大学 3D 校园漫游服务 (端口: ${PORT})..."
nohup npx vite --host 0.0.0.0 --port "$PORT" --strictPort >"$LOG_FILE" 2>&1 &
NEW_PID=$!
echo "$NEW_PID" >"$PID_FILE"

# 等待端口就绪
READY=0
for _ in $(seq 1 50); do
  if ! kill -0 "$NEW_PID" 2>/dev/null; then
    echo "[gzhu_3d] 启动失败，请查看日志：$LOG_FILE"
    tail -n 20 "$LOG_FILE" 2>/dev/null || true
    rm -f "$PID_FILE"
    exit 1
  fi
  if command -v lsof >/dev/null 2>&1 && lsof -i "tcp:${PORT}" -sTCP:LISTEN >/dev/null 2>&1; then
    READY=1
    break
  fi
  sleep 0.25
done

# 获取局域网 IP 方便手机扫码或同网段 H5 预览
LAN_IP=""
if command -v ipconfig >/dev/null 2>&1; then
  LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
fi

LOCAL_URL="http://localhost:${PORT}/"
LAN_URL=""
if [ -n "$LAN_IP" ]; then
  LAN_URL="http://${LAN_IP}:${PORT}/"
fi

echo ""
echo "============================================================"
echo "  广州大学 · 大学城校区 3D 校园漫游已启动 (PID: ${NEW_PID})"
echo "------------------------------------------------------------"
echo "  本机点击打开:  ${LOCAL_URL}"
if [ -n "$LAN_URL" ]; then
  echo "  手机 H5 预览:  ${LAN_URL}"
fi
echo "------------------------------------------------------------"
echo "  运行日志:  ${LOG_FILE}"
echo "  停止服务:  ./bin/stop.sh"
echo "============================================================"
echo ""

if [ "$READY" -eq 0 ]; then
  echo "[gzhu_3d] 提示：服务仍在初始化中，如页面暂未响应可稍等 1-2 秒后刷新。"
fi
