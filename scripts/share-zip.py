"""Build deck/Viva-Magenta-Live-share.zip: the deck plus one-click add-in installers.

    python scripts/share-zip.py

The zip unpacks to one folder:
    Viva-Magenta-Live/
      Viva-Magenta-Live.pptx
      README.txt                (Korean how-to for the person receiving it)
      manifest.xml              (docs/addin/manifest.xml, unchanged)
      install-windows.cmd   uninstall-windows.cmd
      install-mac.command   uninstall-mac.command   (stored as executable)
"""
import re
import time
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DECK = ROOT / 'deck' / 'Viva-Magenta-Live.pptx'
MANIFEST = ROOT / 'docs' / 'addin' / 'manifest.xml'
OUT = ROOT / 'deck' / 'Viva-Magenta-Live-share.zip'
FOLDER = 'Viva-Magenta-Live/'
SITE = 'https://hyominyams.github.io/viva-magenta-live/'

ADDIN_ID = re.search(r'<Id>([^<]+)</Id>', MANIFEST.read_text(encoding='utf-8')).group(1)
NAME = 'Viva Magenta Live'

WIN_INSTALL = rf"""@echo off
chcp 65001 >nul
setlocal
rem Installs the "{NAME}" PowerPoint add-in for this Windows user (no admin rights needed).
set "ID={ADDIN_ID}"
set "SRC=%~dp0manifest.xml"
if not exist "%SRC%" goto :nozip
set "DEST=%LOCALAPPDATA%\LiveSlide\%ID%"
if not exist "%DEST%" mkdir "%DEST%"
copy /y "%SRC%" "%DEST%\manifest.xml" >nul
if errorlevel 1 goto :fail
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "%ID%" /t REG_SZ /d "%DEST%\manifest.xml" /f >nul
if errorlevel 1 goto :fail
echo.
echo  설치 완료: {NAME}
echo  PowerPoint를 모두 닫았다가 다시 연 뒤 Viva-Magenta-Live.pptx 를 여세요.
echo.
pause
exit /b 0
:nozip
echo.
echo  manifest.xml 을 찾을 수 없습니다.
echo  zip 파일의 압축을 먼저 푼 다음, 풀린 폴더에서 다시 실행해 주세요.
echo.
pause
exit /b 1
:fail
echo.
echo  설치하지 못했습니다. 회사나 학교 PC라면 관리자가 막아 두었을 수 있습니다.
echo.
pause
exit /b 1
"""

WIN_UNINSTALL = rf"""@echo off
chcp 65001 >nul
rem Removes the "{NAME}" PowerPoint add-in for this Windows user.
reg delete "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "{ADDIN_ID}" /f >nul 2>&1
rmdir /s /q "%LOCALAPPDATA%\LiveSlide\{ADDIN_ID}" >nul 2>&1
echo.
echo  지웠습니다: {NAME}
echo.
pause
"""

MAC_INSTALL = f"""#!/bin/sh
# Installs the "{NAME}" PowerPoint add-in for this Mac user.
SRC="$(cd "$(dirname "$0")" && pwd)/manifest.xml"
DIR="$HOME/Library/Containers/com.microsoft.Powerpoint/Data/Documents/wef"
if [ ! -f "$SRC" ]; then
  echo "manifest.xml 을 찾을 수 없습니다. zip 압축을 먼저 풀어 주세요."; exit 1
fi
mkdir -p "$DIR" && cp "$SRC" "$DIR/{ADDIN_ID}.manifest.xml" || {{ echo "설치하지 못했습니다."; exit 1; }}
echo "설치 완료: {NAME}"
echo "PowerPoint를 종료했다가 다시 연 뒤 Viva-Magenta-Live.pptx 를 여세요."
"""

MAC_UNINSTALL = f"""#!/bin/sh
# Removes the "{NAME}" PowerPoint add-in for this Mac user.
rm -f "$HOME/Library/Containers/com.microsoft.Powerpoint/Data/Documents/wef/{ADDIN_ID}.manifest.xml"
echo "지웠습니다: {NAME}"
"""

README = f"""Viva Magenta Live: 슬라이드 안에서 살아 움직이는 PPT
==================================================

■ 그냥 열기
  Viva-Magenta-Live.pptx 를 열면 됩니다.
  아래 설치를 하지 않으면 각 장이 완성 화면 그림으로 보입니다(움직이지 않음).

■ 움직이게 하기 (처음 한 번만)

  [Windows]
  1. zip 파일의 압축을 풉니다. (압축 파일 안에서 바로 실행하면 안 됩니다)
  2. install-windows.cmd 를 더블클릭합니다.
     "Windows의 PC 보호" 창이 뜨면 [추가 정보] → [실행]을 누릅니다.
  3. PowerPoint를 모두 닫았다가 다시 열고, Viva-Magenta-Live.pptx 로 슬라이드 쇼를 합니다.

  [Mac]
  1. zip 파일의 압축을 풉니다.
  2. install-mac.command 를 더블클릭합니다.
     열리지 않으면: 시스템 설정 → 개인정보 보호 및 보안 → 아래쪽 [그래도 열기]
     또는 터미널에 sh 와 빈칸 하나를 입력하고, install-mac.command 파일을 터미널 창에 끌어다 놓은 뒤 Enter
  3. PowerPoint를 종료했다가 다시 엽니다.

  [PowerPoint 웹]
  삽입 → 추가 기능 → 내 추가 기능 → 내 추가 기능 업로드 → manifest.xml 선택

■ 필요한 것
  - 인터넷 연결: 슬라이드 화면을 https://hyominyams.github.io 에서 불러옵니다.
  - Windows는 Microsoft 365 또는 Office 2021 이후를 권장합니다.
  - 회사나 학교 PC는 관리자가 추가 기능을 막아 두었을 수 있습니다. 그래도 그림으로 발표는 됩니다.

■ 발표 팁
  - 화면을 클릭하거나 끌어 보세요. 슬라이드마다 반응이 다릅니다.
  - 화면을 클릭한 뒤에도 클리커·방향키로 다음 장에 넘어갑니다.
  - 처음 열 때 몇 초 걸릴 수 있습니다. 발표 전에 슬라이드 쇼를 한 바퀴 넘겨 두세요.

■ 지우기
  uninstall-windows.cmd 또는 uninstall-mac.command 를 실행합니다.

■ 설치 없이 브라우저에서 보기
  {SITE}
"""


def add(z, name, data, mode=0o644, crlf=False, bom=False):
    if isinstance(data, str):
        if crlf:
            data = data.replace('\r\n', '\n').replace('\n', '\r\n')
        data = ('\ufeff' if bom else '') + data
        data = data.encode('utf-8')
    info = zipfile.ZipInfo(FOLDER + name, time.localtime()[:6])
    info.compress_type = zipfile.ZIP_DEFLATED
    info.create_system = 3                      # unix, so macOS keeps the mode bits
    info.external_attr = (0o100000 | mode) << 16
    z.writestr(info, data)


def main():
    with zipfile.ZipFile(OUT, 'w') as z:
        add(z, 'Viva-Magenta-Live.pptx', DECK.read_bytes())
        add(z, 'README.txt', README, crlf=True, bom=True)
        add(z, 'manifest.xml', MANIFEST.read_bytes())
        add(z, 'install-windows.cmd', WIN_INSTALL, crlf=True)
        add(z, 'uninstall-windows.cmd', WIN_UNINSTALL, crlf=True)
        add(z, 'install-mac.command', MAC_INSTALL, mode=0o755)
        add(z, 'uninstall-mac.command', MAC_UNINSTALL, mode=0o755)
    print(f'wrote {OUT.relative_to(ROOT)}  ({OUT.stat().st_size / 1e6:.1f} MB, add-in {ADDIN_ID})')


if __name__ == '__main__':
    main()
