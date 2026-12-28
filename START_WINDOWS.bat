@echo off
setlocal
title IEEE EPI SB - Ascent
pushd "%~dp0" || exit /b 1
if not exist "src\main.js" goto extract
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)" >nul 2>&1
if not errorlevel 1 goto node
py -3 -c "import sys;sys.exit(sys.version_info < (3,8))" >nul 2>&1
if not errorlevel 1 goto py
python -c "import sys;sys.exit(sys.version_info < (3,8))" >nul 2>&1
if not errorlevel 1 goto python
echo To run locally, install Node.js 20 or newer, or Python 3.8 or newer.
echo Uploading the site to GitHub Pages does not require either.
pause
goto done
:extract
echo Extract the full ZIP before starting the preview.
pause
goto done
:node
node scripts\serve.mjs --open
goto stopped
:py
echo Open http://127.0.0.1:8080/ in your browser. Press Ctrl+C to stop.
py -3 -m http.server 8080 --bind 127.0.0.1
goto stopped
:python
echo Open http://127.0.0.1:8080/ in your browser. Press Ctrl+C to stop.
python -m http.server 8080 --bind 127.0.0.1
:stopped
if errorlevel 1 pause
:done
popd
endlocal
