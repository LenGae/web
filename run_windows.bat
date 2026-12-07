@echo off
cd /d "%~dp0"
call flutter --no-version-check --suppress-analytics run -d windows
