@echo off
setlocal
set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
set "ADB=%ANDROID_HOME%\platform-tools\adb.exe"
set "EMU=%ANDROID_HOME%\emulator\emulator.exe"

echo [1/3] Checking connected Android devices...
"%ADB%" start-server >nul 2>&1
for /f "skip=1 tokens=1,2" %%A in ('"%ADB%" devices') do (
    if "%%B"=="device" goto :has_device
)

echo [2/3] No Android device attached. Launching emulator Medium_Phone_API_36.1...
start "" "%EMU%" -avd Medium_Phone_API_36.1
echo Waiting for Android emulator to boot...
"%ADB%" wait-for-device
:wait_boot
for /f "delims=" %%B in ('"%ADB%" shell getprop sys.boot_completed 2^>nul') do (
    if "%%B"=="1" goto :has_device
)
timeout /t 2 /nobreak >nul
goto :wait_boot

:has_device
echo [3/3] Starting SecureNet Client via Flutter...
cd /d "%~dp0"
call flutter --no-version-check --suppress-analytics run
