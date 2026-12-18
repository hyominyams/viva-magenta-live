---
name: html-in-pptx
description: PowerPoint(.pptx) 슬라이드 안에 움직이고 클릭되는 HTML/웹 페이지를 넣을 때 사용한다. 인터랙티브 HTML 슬라이드 만들기, 무료 콘텐츠 추가 기능(Live Slide)으로 PPTX에 내장하기, GitHub Pages 무료 호스팅, 받는 사람용 설치 파일, 끊김 없는 홍보 영상 렌더링까지 다룬다. "PPT 안에 HTML", "PPTX에 웹 넣기", "Web Viewer 대신", "인터랙티브 PPT", live web content in PowerPoint without paid add-ins.
---

# HTML in PPTX (Live Slide)

슬라이드 한 장 = https로 올린 웹 페이지 한 개. PowerPoint의 **콘텐츠 추가 기능**이 그 페이지를 슬라이드 위에 띄운다.
유료 추가 기능 대신 이 폴더의 무료 추가 기능 **Live Slide**를 쓴다. 모든 경로는 이 폴더 기준이다.

## 언제 무엇을 쓰나

| 요청 | 할 일 |
|---|---|
| 새 인터랙티브 슬라이드 | `template/index.html`을 장마다 복사해 content 부분만 작성 |
| 기존 PPTX에 웹 화면 넣기 | `tools/embed.py` |
| 내 추가 기능 / 받는 사람 설치 파일 | `tools/make_manifest.py` |
| 매끄러운 홍보 영상 | `tools/render_frames.mjs` (화면 녹화 금지: PowerPoint는 추가 기능을 초당 ~15장만 내보냄) |
| 사람에게 설명 | `README.md`를 가리키거나 요약 |

## 작업 순서

1. **페이지 작성.** `template/index.html` 런타임 블록은 그대로 두고, content 블록만 바꾼다.
   - 디자인 캔버스는 1920×1080 고정이다. 좌표는 `Live.toStage()`, 포인터는 `Live.pointer`로 받는다.
   - 움직임은 `Live.loop((dt, t) => …)`, CSS 애니메이션·트랜지션, GSAP만 쓴다. `setTimeout`, `setInterval`, `Date.now`, `performance.now`로 움직임을 만들지 않는다(녹화 시계를 안 따름).
   - 등장 효과는 `Live.onEnter`나 `.enter` 클래스에 건다. 다시 보일 때마다 재생된다.
   - `?still`이면 완성 상태를 바로 보여 준다(대체 그림 캡처용). 등장 효과가 끝 상태로 가는지 확인한다.
   - 글꼴·이미지·라이브러리는 같은 사이트에 둔다. 외부 CDN에 기대지 않는다.
2. **호스팅.** 무료 https 호스팅(GitHub Pages: Settings → Pages → main, `/` 또는 `/docs`)에 올린다. 주소는 반드시 `https://`.
3. **추가 기능.**
   - 공용: `addin/manifest.xml`(+ `addin/install-*.cmd|command`). 이 저장소의 GitHub Pages에서 서비스된다.
   - 전용(권장): `addin/` 폴더를 사용자의 Pages에 올리고 `python tools/make_manifest.py --host https://…/addin/ --name "…" --out my-addin`. 새 id와 설치·삭제 파일이 생긴다.
   - 설치: Windows `install-windows.cmd`(HKCU\Software\Microsoft\Office\16.0\WEF\Developer, 관리자 불필요), Mac `sh install-mac.command`(~/Library/Containers/com.microsoft.Powerpoint/Data/Documents/wef), 웹은 삽입 → 추가 기능 → 내 추가 기능 업로드. 설치 뒤 PowerPoint를 다시 연다.
4. **PPTX에 넣기.**
   `python tools/embed.py in.pptx out.pptx --manifest <설치한 manifest.xml> --urls urls.txt --capture`
   - urls.txt는 N번째 줄이 N번 슬라이드 주소이고, 빈 줄이나 `-`는 건너뛴다. 한 장씩은 `--url N=https://…`로 준다.
   - `--capture`는 깔린 Chrome/Edge로 대체 그림을 찍는다. 캡처 주소에 `?still`을 붙이면 좋다.
   - `--box l,t,w,h`(%)는 일부 영역에만 넣을 때, `--image N=file`은 대체 그림을 직접 줄 때 쓴다.
   - 원래 슬라이드 내용은 그 아래 남는다. 표준 라이브러리만 쓰고, 어떤 도구로 만든 pptx든 된다.
5. **검증.** 아래 "확인"을 끝까지 한다.

## 확인

- `out.pptx`를 압축 해제 없이 다시 열어 본다(가능하면 PowerPoint에서). 라이브 개체는 PowerPoint COM에서 `Shape.Type == 27`(msoContentApp)로 보인다.
- 슬라이드쇼에서 장마다 확인한다:
  - 페이지가 보이는지(빈 화면 아님)
  - 클릭·드래그가 되는지
  - 클릭 뒤에도 방향키로 넘어가는지
  - 다른 장에 갔다가 돌아와도 정상인지
- 추가 기능이 없는 상태도 생각한다. 대체 그림이 그 장의 내용을 대신 전하는지 본다.
- 사용자 화면이나 모니터를 쓰는 확인은 먼저 사용자에게 묻는다. 헤드리스 브라우저 확인은 화면을 쓰지 않는다.

## 함정 (실제로 겪은 것)

- PowerPoint는 페이지를 **숨긴 채 0×0으로 먼저 로드**한다. 이때 캔버스 크기를 재거나 0 크기 캔버스를 `drawImage`하면 예외가 나서 루프가 죽는다. 템플릿은 보일 때까지 기다리고, 루프 오류를 잡는다.
- 보였다 숨었다 하면서 **등장 애니메이션이 중간에 끊긴다.** GSAP `from()`이 중간 상태를 시작값으로 잡아 요소가 뒤집힌 채 남을 수 있다. 다시 보일 때는 이전 인트로를 끝내고 새로 재생한다.
- 웹 화면을 클릭하면 **키 입력을 페이지가 가져간다.** 페이지에서 `parent.postMessage({type:'live-slide', action:'next'|'prev'}, '*')`로 넘긴다(템플릿에 포함).
- **https만 된다.** 다른 사이트를 띄우면 `X-Frame-Options`/`frame-ancestors`로 막힐 수 있다.
- 매니페스트 **id가 바뀌면** 기존 PPTX의 라이브 개체가 그 추가 기능을 못 찾는다. 배포한 id는 바꾸지 않는다(`make_manifest.py --id`로 유지).
- Windows Office 2016/2019 일부는 구형 웹 엔진이라 최신 JS가 안 돌 수 있다. Office 2021 / Microsoft 365를 권한다.
- **영상:** PowerPoint 화면 녹화는 끊긴다. `render_frames.mjs`는 `?rec=step` 페이지를 1/60초씩 넘기며 찍는다.
  - 다른 런타임이면 `--step`/`--ready` 식을 넘긴다.
  - `?rec=step`에서는 새로 생긴 CSS 애니메이션도 다음 스텝까지 멈춰 있어야 한다(템플릿의 `holdNew`).

## 하지 않을 것

- 유료 추가 기능 구독·결제를 권하거나 진행하지 않는다.
- 사용자 PC의 Office 보안 설정을 낮추지 않는다. 설치는 사용자 권한의 사이드로드만 쓴다.
- 받는 사람이 설치 파일을 실행하는지는 그 사람이 정한다. 대체 그림만으로도 파일이 온전하게 만든다.
