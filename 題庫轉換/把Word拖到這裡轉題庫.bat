@echo off
chcp 65001 >nul
title Word 轉取經題庫
where python >nul 2>nul
if not errorlevel 1 goto USEPY
where py >nul 2>nul
if not errorlevel 1 goto USELAUNCHER
echo 這台電腦沒有安裝 Python，請先到 https://www.python.org 安裝（安裝時勾選 Add Python to PATH）。
pause
goto :EOF
:USEPY
python "%~dp0word_to_bank.py" %*
goto :EOF
:USELAUNCHER
py "%~dp0word_to_bank.py" %*
