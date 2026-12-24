@echo off
echo Stopping Hocus Backend (port 4000) and Dashboard (port 5173)...
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 4000,5173 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }"
echo Hocus servers stopped.
