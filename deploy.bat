@echo off
chcp 65001 > nul
cd /d "%~dp0"
title 取經八十一難 - 部署到雲端
echo ============================================
echo   取經八十一難 部署到 Cloudflare
echo   正式網址：https://xiyou-81.piliwu.workers.dev
echo ============================================
where node > nul 2>&1
if errorlevel 1 (
  echo [X] 找不到 Node.js，請先到 https://nodejs.org 安裝 LTS 版。
  pause
  exit /b 1
)
echo [1/3] 重新建置遊戲頁...
python build.py
if errorlevel 1 goto fail
echo [2/3] 登入 Cloudflare（已登入會直接跳過）...
call npx wrangler whoami > nul 2>&1 || call npx wrangler login
echo [3/3] 部署...
call npx wrangler deploy
if errorlevel 1 goto fail
echo.
echo 完成！網址：https://xiyou-81.piliwu.workers.dev
pause
exit /b 0
:fail
echo.
echo [X] 部署失敗，請把上面的訊息拍照或複製給 Claude。
pause
exit /b 1
