@echo off
cd /d C:\Users\Badodé\SISTEMAS\SIRABI\backend
node src/server.js > startup.log 2>&1
echo Server started, checking health...
timeout /t 3 /nobreak > nul
powershell -Command "Invoke-RestMethod -Uri 'http://127.0.0.1:3001/health'" 2>&1