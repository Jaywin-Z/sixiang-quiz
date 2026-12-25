#!/bin/bash
# 高性能本地静态服务器 (使用 serve)
# 比 python -m http.server 更快，支持 ETag、Range、压缩

PORT=${1:-8080}
echo "正在启动高性能本地服务器..."
echo "访问地址: http://localhost:$PORT"
echo "按 Ctrl+C 停止"
npx --yes serve -l $PORT --no-clipboard
