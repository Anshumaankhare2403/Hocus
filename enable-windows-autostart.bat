@echo off
setlocal
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "STARTUP_VBS=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\HocusAutoApply.vbs"

(
  echo Set WshShell = CreateObject^("WScript.Shell"^)
  echo WshShell.Run """%ROOT%\start-hocus.bat"" --no-browser", 0, False
) > "%STARTUP_VBS%"

echo Installed silent Windows autostart at:
echo   %STARTUP_VBS%
echo Starting Hocus servers silently now...
wscript.exe "%STARTUP_VBS%"
echo Done! Backend (4000) and Dashboard (5173) will now auto-start silently every time you sign in to Windows.
pause
