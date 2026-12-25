@echo off
setlocal
cd /d "%~dp0"

set PORT=3000

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 24 or newer is required. Get it from https://nodejs.org
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

echo Starting Stackfall at http://localhost:%PORT%  ^(Ctrl+C to stop^)
start "" http://localhost:%PORT%
call npm run dev

endlocal
