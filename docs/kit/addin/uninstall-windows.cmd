@echo off
chcp 65001 >nul
rem Removes the "Live Slide" PowerPoint add-in for this Windows user.
reg delete "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "bc76274f-33ad-4740-beb2-c0a3029a7fd2" /f >nul 2>&1
rmdir /s /q "%LOCALAPPDATA%\LiveSlide\bc76274f-33ad-4740-beb2-c0a3029a7fd2" >nul 2>&1
echo Removed "Live Slide".
pause
