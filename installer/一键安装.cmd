@echo off
chcp 65001 >nul
title 花生衣柜 · 一键安装
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" %*
echo.
pause
