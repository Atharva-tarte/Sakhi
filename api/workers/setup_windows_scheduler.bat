@echo off
REM ================================================================
REM Gavali App Safety Timer Worker Windows Scheduled Task Setup
REM ================================================================
REM This script sets up a Windows Scheduled Task to run the Gavali
REM Safety Timer Worker every minute in the background.

set TASK_NAME=GavaliSafetyTimerWorker
set PHP_BIN=C:\xampp\php\php.exe
set SCRIPT_PATH=C:\xampp\htdocs\Gavali App\api\workers\timer_worker.php

echo Registering Windows Task: %TASK_NAME%
schtasks /create /tn "%TASK_NAME%" /tr "\"%PHP_BIN%\" \"%SCRIPT_PATH%\"" /sc minute /mo 1 /f

if %ERRORLEVEL% EQU 0 (
    echo [SUCCESS] Gavali Safety Timer Worker scheduled successfully to run every 60 seconds.
) else (
    echo [NOTICE] If permission was denied, please run this batch file as Administrator.
)
pause
