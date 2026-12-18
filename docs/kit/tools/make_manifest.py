#!/usr/bin/env python3
"""Make your own copy of the Live Slide content add-in: a manifest.xml with a fresh id that
points at the add-in page you host (addin/index.html on any free https host), plus one-click
install / uninstall files for Windows and macOS to hand out with your deck.

Python 3.8+, standard library only.

  python make_manifest.py --host https://YOU.github.io/REPO/kit/addin/ --name "My Live Slides" --out my-addin

writes  my-addin/manifest.xml
        my-addin/install-windows.cmd   my-addin/uninstall-windows.cmd
        my-addin/install-mac.command   my-addin/uninstall-mac.command
"""
import argparse
import os
import stat
import sys
import uuid
from urllib.parse import urlparse
from xml.sax.saxutils import escape, quoteattr

MANIFEST = """<?xml version="1.0" encoding="UTF-8"?>
<!-- {name}: a content add-in that shows one web page inside a PowerPoint slide.
     Each inserted copy keeps its own page address in the presentation (setting "url"). -->
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1"
           xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
           xsi:type="ContentApp">
  <Id>{id}</Id>
  <Version>{version}</Version>
  <ProviderName>{provider}</ProviderName>
  <DefaultLocale>ko-KR</DefaultLocale>
  <DisplayName DefaultValue={name_attr}/>
  <Description DefaultValue={desc_attr}/>
  <IconUrl DefaultValue="{host}icon-32.png"/>
  <HighResolutionIconUrl DefaultValue="{host}icon-64.png"/>
  <SupportUrl DefaultValue="{support}"/>
  <AppDomains>
{domains}
  </AppDomains>
  <Hosts>
    <Host Name="Presentation"/>
  </Hosts>
  <DefaultSettings>
    <SourceLocation DefaultValue="{host}"/>
    <RequestedWidth>960</RequestedWidth>
    <RequestedHeight>540</RequestedHeight>
  </DefaultSettings>
  <Permissions>ReadDocument</Permissions>
  <AllowSnapshot>true</AllowSnapshot>
</OfficeApp>
"""

# Windows: PowerPoint loads add-ins listed under this key (per user, no admin rights needed).
WIN_INSTALL = r"""@echo off
chcp 65001 >nul
rem Installs the "{name}" PowerPoint add-in for this Windows user. Close PowerPoint first.
set "DEST=%LOCALAPPDATA%\LiveSlide\{id}"
if not exist "%DEST%" mkdir "%DEST%"
copy /y "%~dp0manifest.xml" "%DEST%\manifest.xml" >nul
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "{id}" /t REG_SZ /d "%DEST%\manifest.xml" /f >nul
if errorlevel 1 (echo Install failed. & pause & exit /b 1)
echo Installed "{name}". Open PowerPoint again to see the live slides.
pause
"""
WIN_UNINSTALL = r"""@echo off
chcp 65001 >nul
rem Removes the "{name}" PowerPoint add-in for this Windows user.
reg delete "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "{id}" /f >nul 2>&1
rmdir /s /q "%LOCALAPPDATA%\LiveSlide\{id}" >nul 2>&1
echo Removed "{name}".
pause
"""
# macOS: PowerPoint loads manifests from this folder (sideloading on Mac).
MAC_INSTALL = """#!/bin/sh
# Installs the "{name}" PowerPoint add-in for this Mac user. Quit PowerPoint first.
DIR="$HOME/Library/Containers/com.microsoft.Powerpoint/Data/Documents/wef"
mkdir -p "$DIR" && cp "$(dirname "$0")/manifest.xml" "$DIR/{id}.manifest.xml" \\
  && echo 'Installed "{name}". Open PowerPoint again to see the live slides.'
"""
MAC_UNINSTALL = """#!/bin/sh
# Removes the "{name}" PowerPoint add-in for this Mac user.
rm -f "$HOME/Library/Containers/com.microsoft.Powerpoint/Data/Documents/wef/{id}.manifest.xml"
echo 'Removed "{name}".'
"""


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--host', required=True, help='https address of the folder serving addin/index.html (ends with /)')
    ap.add_argument('--name', default='Live Slide', help='name shown in PowerPoint')
    ap.add_argument('--provider', default=None, help='provider name (default: the add-in name)')
    ap.add_argument('--description', default='슬라이드 안에 웹 페이지를 그대로 띄웁니다.')
    ap.add_argument('--id', default=None, help='keep an existing add-in id (default: a new one)')
    ap.add_argument('--version', default='1.0.0.0')
    ap.add_argument('--domain', action='append', default=[], help='extra https origin the add-in may navigate to')
    ap.add_argument('--out', default='.', help='folder to write into')
    a = ap.parse_args()

    host = a.host if a.host.endswith('/') else a.host + '/'
    u = urlparse(host)
    if u.scheme != 'https' or not u.netloc:
        sys.exit('--host must be an https:// address (PowerPoint only loads add-ins over https)')
    add_id = a.id or str(uuid.uuid4())
    origins = [f'https://{u.netloc}'] + [d.rstrip('/') for d in a.domain]
    domains = '\n'.join(f'    <AppDomain>{escape(d)}</AppDomain>' for d in dict.fromkeys(origins))
    fields = dict(id=add_id, version=a.version, name=a.name, provider=escape(a.provider or a.name),
                  name_attr=quoteattr(a.name), desc_attr=quoteattr(a.description), host=escape(host),
                  support=escape(host), domains=domains)

    os.makedirs(a.out, exist_ok=True)
    files = {
        'manifest.xml': MANIFEST.format(**fields),
        'install-windows.cmd': WIN_INSTALL.format(**fields),
        'uninstall-windows.cmd': WIN_UNINSTALL.format(**fields),
        'install-mac.command': MAC_INSTALL.format(**fields),
        'uninstall-mac.command': MAC_UNINSTALL.format(**fields),
    }
    for name, text in files.items():
        path = os.path.join(a.out, name)
        newline = '\r\n' if name.endswith('.cmd') else '\n'
        with open(path, 'w', encoding='utf-8', newline=newline) as f:
            f.write(text)
        if name.endswith('.command'):
            os.chmod(path, os.stat(path).st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
    print(f'add-in id {add_id}')
    print(f'wrote {", ".join(files)} to {os.path.abspath(a.out)}')


if __name__ == '__main__':
    main()
