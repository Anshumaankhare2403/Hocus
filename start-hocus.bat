@echo off
setlocal
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

echo Starting Hocus AutoApply Pro...
sc query MongoDB | findstr /I "RUNNING" >nul
if errorlevel 1 (
  echo Starting MongoDB service...
  net start MongoDB >nul 2>&1
)

powershell -NoProfile -Command "if (-not (Get-NetTCPConnection -LocalPort 4000 -ErrorAction SilentlyContinue)) { exit 1 }" >nul 2>&1
if errorlevel 1 (
  echo Launching Backend API on http://localhost:4000 ...
  start "Hocus Backend" /min cmd /c "cd /d "%ROOT%\apps\backend" && node dist\index.js"
) else (
  echo Backend API is already running on port 4000.
)

powershell -NoProfile -Command "if (-not (Get-NetTCPConnection -LocalPort 5173 -ErrorAction SilentlyContinue)) { exit 1 }" >nul 2>&1
if errorlevel 1 (
  echo Launching Web Dashboard on http://localhost:5173 ...
  start "Hocus Dashboard" /min cmd /c "cd /d "%ROOT%\apps\dashboard" && node "%ROOT%\apps\dashboard\node_modules\vite\bin\vite.js" preview --host localhost --port 5173"
) else (
  echo Web Dashboard is already running on port 5173.
)

ping -n 3 127.0.0.1 >nul
if /I not "%~1"=="--no-browser" start "" "http://localhost:5173"
echo Ready!
echo   Dashboard: http://localhost:5173
echo   Backend:   http://localhost:4000
echo Run stop-hocus.bat to stop the background servers.
