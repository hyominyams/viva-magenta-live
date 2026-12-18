@echo off
chcp 65001 >nul
rem Installs the "Live Slide" PowerPoint add-in for this Windows user. Close PowerPoint first.
set "DEST=%LOCALAPPDATA%\LiveSlide\bc76274f-33ad-4740-beb2-c0a3029a7fd2"
if not exist "%DEST%" mkdir "%DEST%"
copy /y "%~dp0manifest.xml" "%DEST%\manifest.xml" >nul
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "bc76274f-33ad-4740-beb2-c0a3029a7fd2" /t REG_SZ /d "%DEST%\manifest.xml" /f >nul
if errorlevel 1 (echo Install failed. & pause & exit /b 1)
echo Installed "Live Slide". Open PowerPoint again to see the live slides.
pause
