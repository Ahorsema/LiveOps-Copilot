@echo off
setlocal EnableExtensions
title LiveOps Copilot - local AI model
echo LiveOps local AI setup - Ollama and Qwen3
set "OLLAMA_EXE=ollama"
where ollama >nul 2>nul
if not errorlevel 1 goto select
if exist "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" set "OLLAMA_EXE=%LOCALAPPDATA%\Programs\Ollama\ollama.exe"
if not exist "%OLLAMA_EXE%" goto missing
:select
echo.
echo 1 - Qwen3 4B ^(recommended, about 2.5GB^)
echo 2 - Qwen3 1.7B ^(lighter, about 1.4GB^)
choice /c 12 /n /m "Select 1 or 2: "
if errorlevel 2 goto light
set "MODEL=qwen3:4b"
goto check
:light
set "MODEL=qwen3:1.7b"
:check
"%OLLAMA_EXE%" list >nul 2>nul
if not errorlevel 1 goto pull
echo Launching local Ollama server...
start "Ollama local server" "%OLLAMA_EXE%" serve
timeout /t 5 /nobreak >nul
:pull
echo Downloading %MODEL% if not already cached. Keep this window open.
"%OLLAMA_EXE%" pull "%MODEL%"
if errorlevel 1 goto failed
echo READY: %MODEL% installed. Keep Ollama running.
echo Start the usual LiveOps ASR service and choose the same model in the AI panel.
pause
exit /b 0
:missing
echo Ollama is not installed. Open https://ollama.com/download/windows
echo Install the official Windows app, then run this script again.
pause
exit /b 1
:failed
echo Model download failed. Verify Ollama is running, internet and disk space.
pause
exit /b 1
