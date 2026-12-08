@echo off
setlocal EnableExtensions DisableDelayedExpansion
title LiveOps Copilot - Local ASR repair
cd /d "%~dp0"
echo [LiveOps] ASR launcher 0.3.1
echo [1/5] Checking extracted files...
if not exist "%~dp0asr_server.py" goto not_extracted
if not defined LOCALAPPDATA goto no_local
set "ROOT=%LOCALAPPDATA%\LiveOpsCopilot"
set "VENV=%ROOT%\asr-venv-031"
set "LOG=%ROOT%\asr-setup.log"
if not exist "%ROOT%" mkdir "%ROOT%"
if not exist "%ROOT%" goto no_local
> "%LOG%" echo LiveOps ASR setup 0.3.1
echo [2/5] Finding a working 64-bit Python 3.10-3.13...
if exist "%VENV%\Scripts\python.exe" goto validate_venv
where py >> "%LOG%" 2>&1
if errorlevel 1 goto check_path
call :probe py -3.12
if not errorlevel 1 goto create
call :probe py -3.11
if not errorlevel 1 goto create
call :probe py -3.10
if not errorlevel 1 goto create
call :probe py -3.13
if not errorlevel 1 goto create
:check_path
where python >> "%LOG%" 2>&1
if errorlevel 1 goto missing
call :probe python
if errorlevel 1 goto missing
:create
echo [3/5] Creating a fresh user-local virtual environment...
%PY_CMD% -m venv "%VENV%" >> "%LOG%" 2>&1
if errorlevel 1 goto venv_failed
:validate_venv
"%VENV%\Scripts\python.exe" -c "import sys,struct; assert (3,10)<=sys.version_info[:2]<=(3,13) and struct.calcsize('P')==8; print(sys.version)" >> "%LOG%" 2>&1
if errorlevel 1 goto venv_failed
echo [4/5] Checking speech recognition dependencies...
"%VENV%\Scripts\python.exe" -c "import faster_whisper" >> "%LOG%" 2>&1
if not errorlevel 1 goto run
echo First setup: installing faster-whisper. Please keep this window open.
echo Installer log: "%LOG%"
"%VENV%\Scripts\python.exe" -m pip install --disable-pip-version-check --retries 2 --timeout 30 --index-url https://pypi.org/simple "faster-whisper>=1.1,<2"
if errorlevel 1 goto pip_failed
"%VENV%\Scripts\python.exe" -c "import faster_whisper; print(faster_whisper.__version__)" >> "%LOG%" 2>&1
if errorlevel 1 goto pip_failed
:run
if /I "%2"=="sensevoice" goto sensevoice
goto launch
:sensevoice
echo Checking Chinese SenseVoice engine...
"%VENV%\Scripts\python.exe" -c "import sherpa_onnx; assert hasattr(sherpa_onnx.OfflineRecognizer, 'from_sense_voice')" >> "%LOG%" 2>&1
if not errorlevel 1 goto launch
echo Installing local SenseVoice runtime...
"%VENV%\Scripts\python.exe" -m pip install --disable-pip-version-check --retries 2 --timeout 30 --index-url https://pypi.org/simple "sherpa-onnx>=1.12,<2"
if errorlevel 1 goto pip_failed
:launch
echo [5/5] Starting ASR. First launch downloads the selected model.
echo Keep this window open until READY appears. This may take several minutes.
"%VENV%\Scripts\python.exe" -u "%~dp0asr_server.py" %*
if errorlevel 1 goto runtime_failed
exit /b 0
:probe
%* -c "import sys,struct; assert (3,10)<=sys.version_info[:2]<=(3,13) and struct.calcsize('P')==8; print(sys.executable,sys.version)" >> "%LOG%" 2>&1
if errorlevel 1 exit /b 1
set "PY_CMD=%*"
exit /b 0
:not_extracted
echo ERROR: asr_server.py is missing. Extract the full V0.3 zip first.
goto finish
:no_local
echo ERROR: Cannot create user-local working folder. Check Windows permissions.
goto finish
:missing
echo ERROR [PYTHON_NOT_FOUND]: No working 64-bit Python 3.10-3.13 was found.
echo Install Python 3.12 64-bit from https://www.python.org/downloads/windows/
echo Enable Add Python to PATH, then run this launcher again.
goto show_log
:venv_failed
echo ERROR [VENV_FAILED]: Python virtual environment could not be created or started.
echo The old V0.3 environment has not been removed.
goto show_log
:pip_failed
echo ERROR [PIP_FAILED]: Dependency installation or import failed.
echo The pip error above may explain why. Check network and screenshot this window.
goto show_log
:runtime_failed
echo ERROR [ASR_RUNTIME_FAILED]: Model download, model startup or port 8765 failed.
echo The actual Python error is printed immediately above.
goto finish
:show_log
echo.
echo ---------------- SETUP LOG ----------------
type "%LOG%"
echo -------------------------------------------
:finish
echo.
echo Please send a screenshot of the error above to troubleshoot.
pause
exit /b 1
