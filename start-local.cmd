@echo off
rem Starts Mayur on this computer: http://localhost:3001
rem Double-click this file. KEEP THE WINDOW OPEN while you use the app; close it to stop.
title Mayur - keep this window open
cd /d "%~dp0"

echo [1/3] Starting the database...
call "C:\Users\HP\PostgreSQL\start-postgres.cmd"
timeout /t 6 /nobreak >nul
"C:\Users\HP\PostgreSQL\pgsql\bin\pg_isready.exe" -h 127.0.0.1 -p 5433
if errorlevel 1 (
  echo The database did not start. See C:\Users\HP\PostgreSQL\pg.log
  pause
  exit /b 1
)

echo [2/3] Checking the app is built...
if not exist ".next\BUILD_ID" call npm run build

echo [3/3] Starting Mayur. Open  http://localhost:3001  in your browser.
echo       Owner login: admin    Employee login: staff
echo.
call npx next start -p 3001
echo.
echo Mayur has stopped.
pause
