@echo off
setlocal
cd /d "%~dp0"
call "%~dp0start-asr.cmd" --model sensevoice --language zh
exit /b %errorlevel%
