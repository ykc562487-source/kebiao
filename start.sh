#!/bin/bash
# 一键启动课表网站本地服务器（局域网可访问，手机可安装）
cd "$(dirname "$0")"
PORT=${1:-8765}
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)
echo "=============================="
echo "  课表网站已启动"
echo "  电脑访问：http://127.0.0.1:$PORT"
if [ -n "$IP" ]; then
  echo "  手机访问（同一 Wi-Fi）：http://$IP:$PORT"
fi
echo "  按 Ctrl+C 停止"
echo "=============================="
python3 -m http.server "$PORT" --bind 0.0.0.0
