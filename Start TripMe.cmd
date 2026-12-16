@echo off
setlocal
if not defined TRIPME_LOCAL_DEMO set TRIPME_LOCAL_DEMO=1
cd /d "%~dp0"
if not exist node_modules\.bin\vite.cmd (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
if not exist dist\sw.js (
  call npm.cmd run build
  if errorlevel 1 goto failed
)
call node_modules\.bin\vite.cmd preview --host 127.0.0.1 --port 4173 --strictPort --open
if errorlevel 1 goto failed
exit /b 0
:failed
echo Check that Node and npm are installed and port 4173 is available.
pause
exit /b 1
