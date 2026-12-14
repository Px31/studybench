@echo off
rem Studybench launcher — double-click to start the platform and open the browser.
cd /d "%~dp0"
set "PY="
where python >nul 2>nul && set "PY=python"
if not defined PY where py >nul 2>nul && set "PY=py -3"
if not defined PY (
  echo Python 3.10+ was not found on PATH.
  echo Install Python from python.org and try again.
  pause
  exit /b 1
)
%PY% server.py
if errorlevel 1 (
  echo.
  echo Server exited with an error. Scroll up for the traceback.
  pause
)