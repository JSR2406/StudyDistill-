@echo off
setlocal enabledelayedexpansion

cd /d "%~dp0"

echo [OmniResearch AI] Initializing Environment...

if not exist venv (
    echo Creating virtual environment...
    python -m venv venv
)

echo Activating environment...
call venv\Scripts\activate.bat

echo Checking dependencies...
pip install -r requirements.txt -q

if "%~1"=="" (
    echo.
    echo Usage: run.bat "Your Research Topic" [--provider name]
    echo.
    pause
    exit /b
)

python main.py %*
pause
