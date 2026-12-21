
@echo off
chcp 65001 >nul
title 视频播放器服务器

cd /d C:\video-player

echo 正在启动视频播放器……
echo.

node server.js

echo.
echo 服务器已经停止。
pause
