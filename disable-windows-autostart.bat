@echo off
set "STARTUP_VBS=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\HocusAutoApply.vbs"
if exist "%STARTUP_VBS%" (
  del /f /q "%STARTUP_VBS%"
  echo Removed HocusAutoApply.vbs from Windows Startup.
) else (
  echo Windows autostart was not installed.
)
call "%~dp0stop-hocus.bat"
pause
