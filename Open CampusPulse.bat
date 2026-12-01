@echo off
setlocal
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js and npm are required. Install Node.js 20 or newer, then try again.
  pause
  exit /b 1
)

if not exist "client\node_modules\vite\package.json" (
  echo Installing client dependencies...
  call npm install --prefix client
  if errorlevel 1 goto failed
)

if not exist "server\node_modules\express\package.json" (
  echo Installing server dependencies...
  call npm install --prefix server
  if errorlevel 1 goto failed
)

set START_API=1
powershell -NoProfile -Command "try { $response = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5001/api/health' -TimeoutSec 2; if ($response.StatusCode -eq 200) { exit 0 } } catch {}; exit 1" >nul 2>nul
if not errorlevel 1 set START_API=0

set START_WEB=1
powershell -NoProfile -Command "try { $response = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:4173/' -TimeoutSec 2; if ($response.StatusCode -eq 200) { exit 0 } } catch {}; exit 1" >nul 2>nul
if not errorlevel 1 set START_WEB=0

if "%START_API%"=="1" start "CampusPulse API" /D "%~dp0" cmd /k "npm run dev --prefix server"
if "%START_WEB%"=="1" start "CampusPulse Web" /D "%~dp0" cmd /k "npm run dev --prefix client"

powershell -NoProfile -Command "$deadline = (Get-Date).AddSeconds(90); while ((Get-Date) -lt $deadline) { try { $response = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:4173/' -TimeoutSec 2; if ($response.StatusCode -eq 200) { Start-Process 'http://127.0.0.1:4173/'; exit 0 } } catch {}; Start-Sleep -Seconds 1 }; exit 1"
if errorlevel 1 goto failed
exit /b 0

:failed
echo CampusPulse did not start. Check the API and web server windows for details.
pause
exit /b 1
