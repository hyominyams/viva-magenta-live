# Live Slide 키트: PPTX 안에 살아 있는 HTML 슬라이드 넣기

PowerPoint 슬라이드 안에 **움직이고 클릭되는 웹 페이지**를 그대로 띄워 발표하는 방법을 모았습니다.
모든 과정은 **무료 도구**만 쓰고, Windows·Mac 어디서나 할 수 있게 만들었습니다.

```
kit/
├─ addin/      무료 콘텐츠 추가 기능 "Live Slide" (페이지·매니페스트·설치 파일)
├─ template/   슬라이드 한 장짜리 시작 템플릿 (PowerPoint에서 깨지는 부분 처리 포함)
├─ tools/
│  ├─ make_manifest.py   나만의 추가 기능 매니페스트 + 받는 사람용 설치 파일 만들기
│  ├─ embed.py           아무 .pptx의 원하는 장에 라이브 웹 화면 넣기
│  └─ render_frames.mjs  끊김 없는 60fps 홍보 영상 렌더링
├─ README.md   (이 문서)
└─ SKILL.md    AI 에이전트용 작업 지침 (스킬 폴더에 그대로 넣어 쓸 수 있음)
```

## 원리

PowerPoint에는 **콘텐츠 추가 기능(Office Add-in)**이라는 공식 기능이 있습니다. 슬라이드 위에 작은 웹 브라우저 창을 놓는 것입니다.
Windows는 WebView2(Edge), Mac은 WebKit, PowerPoint 웹은 브라우저 자체로 그립니다.
"Web Viewer" 같은 유료 추가 기능도 결국 이 창에 주소를 띄우는 것이라서, 이 키트는 그 역할을 하는 **Live Slide**라는 무료 추가 기능을 직접 둡니다.

```
[ .pptx ] ─ 슬라이드마다 "Live Slide" 개체 (주소는 파일 안에 저장)
     │
     ▼  PowerPoint가 추가 기능 페이지를 엶 (https)
[ addin/index.html ] ─ iframe ─▶ [ 내 슬라이드 페이지 https://… ]
```

추가 기능이 없는 PC에서는 같은 자리에 **대체 그림**(페이지 스크린샷)이 보입니다. 그래서 파일이 깨지지 않습니다.

## 필요한 것 (모두 무료)

| 무엇 | 왜 | 비고 |
|---|---|---|
| PowerPoint | 발표 | Windows는 Office 2021 또는 Microsoft 365 권장(WebView2), Mac 2016 이후, PowerPoint 웹 |
| https 호스팅 | 페이지를 올릴 곳 | GitHub Pages(무료). Netlify·Cloudflare Pages 무료 요금제도 가능 |
| Python 3.8+ | `make_manifest.py`, `embed.py` | 표준 라이브러리만 사용, `pip install` 필요 없음 |
| Chrome 또는 Edge | 대체 그림 자동 캡처 (선택) | 이미 깔린 것 사용 |
| Node.js 22+, ffmpeg | 홍보 영상 렌더링 (선택) | |

## 빠른 길: 5단계

### 1. 슬라이드 페이지 만들기

[`template/index.html`](template/index.html)을 장마다 복사해서 `content` 부분만 바꿉니다.
템플릿 맨 위 런타임이 **PowerPoint에서만 생기는 문제**를 이미 처리합니다.

- **1920×1080 고정 캔버스**를 상자 크기에 맞춰 줄이고 늘립니다(레터박스).
- PowerPoint는 페이지를 **숨긴 채로, 0×0 크기로 먼저 불러오기도 합니다.** 이때 캔버스 크기를 재면 0이 되어 그림이 사라집니다. 템플릿은 보일 때까지 기다립니다.
- **애니메이션 루프는 하나**만 돌고, 한 프레임에서 오류가 나도 멈추지 않습니다.
- 슬라이드를 넘겼다 돌아오면 페이지가 살아 있는 채로 다시 보일 수 있습니다. 이때 `Live.onEnter`로 **등장 효과를 다시 재생**합니다.
- 페이지를 클릭하면 키 입력이 페이지로 갑니다. 템플릿은 **클리커·방향키를 PowerPoint로 넘깁니다**(`postMessage`).
- `?still`을 붙이면 등장 효과 없이 완성 화면이 나옵니다(대체 그림 캡처용).
- `?rec=step`을 붙이면 프레임 단위 녹화 모드가 됩니다(영상 렌더링용).

직접 만들 때 지킬 것:

- 움직임은 `Live.loop`, CSS 애니메이션, GSAP로 만듭니다. `setTimeout`, `setInterval`, `Date.now`로 움직이면 녹화 시계를 따르지 않습니다.
- 글꼴·이미지·라이브러리는 **같은 사이트에 함께 올립니다.** 외부 CDN은 발표장 네트워크에서 막힐 수 있습니다.
- 다른 사이트를 iframe으로 띄우려면 그 사이트가 프레임을 허용해야 합니다(`X-Frame-Options` 없음).

### 2. 무료로 올리기 (GitHub Pages)

1. GitHub에서 새 저장소를 만들고 슬라이드 폴더를 올립니다. 예: `slides/01/index.html`.
2. **Settings → Pages → Branch: `main`, 폴더 `/ (root)` 또는 `/docs`** 를 고르고 저장합니다.
3. 1~2분 뒤 `https://아이디.github.io/저장소/slides/01/` 주소로 열리면 끝입니다.

PowerPoint 추가 기능은 **https 주소만** 엽니다.

### 3. 추가 기능 설치

**가장 쉬운 길: 공용 Live Slide.** 이 저장소가 무료로 올려 둔 추가 기능입니다.
[`addin/`](addin/) 폴더에서 운영체제에 맞는 설치 파일을 받아 실행하고, PowerPoint를 다시 엽니다.

| 환경 | 방법 |
|---|---|
| Windows | `install-windows.cmd` 실행 → PowerPoint 다시 열기. 관리자 권한 필요 없음(현재 사용자 레지스트리). 지우기: `uninstall-windows.cmd` |
| Mac | 터미널에서 `sh install-mac.command` 실행 → PowerPoint 다시 열기. 지우기: `sh uninstall-mac.command` |
| PowerPoint 웹 | **삽입 → 추가 기능 → 내 추가 기능 → 내 추가 기능 업로드** → `manifest.xml` 선택 |

**나만의 추가 기능**(권장: 공용 주소가 사라져도 내 발표는 그대로)은 이렇게 만듭니다.

```
# 1) addin/ 폴더를 내 GitHub Pages에 그대로 올린다 → https://아이디.github.io/저장소/addin/
# 2) 그 주소로 매니페스트와 설치 파일을 만든다 (새 id가 생김)
python tools/make_manifest.py --host https://아이디.github.io/저장소/addin/ --name "우리 반 라이브 슬라이드" --out my-addin
```

`my-addin/`에 `manifest.xml`과 Windows·Mac 설치·삭제 파일이 생깁니다. 이 폴더를 발표 파일과 함께 나눠 주면 됩니다.

> 회사·학교 PC에서 관리자가 추가 기능을 막아 두었으면 설치가 안 될 수 있습니다. 그래도 대체 그림으로 발표는 됩니다.

### 4. PPTX에 넣기

**자동(권장):** 이미 만든 아무 `.pptx`(PowerPoint, Keynote·Google Slides에서 내보낸 것 포함)의 원하는 장에 라이브 화면을 얹습니다. 원래 내용은 그 아래 그대로 남습니다.

```
# urls.txt: N번째 줄 = N번 슬라이드 주소, 비우거나 '-' 이면 보통 슬라이드
python tools/embed.py 발표.pptx 발표-live.pptx --manifest addin/manifest.xml --urls urls.txt --capture
```

- `--capture`: 이미 깔린 Chrome/Edge로 각 페이지를 찍어 **대체 그림**으로 넣습니다. 주소에 `?still`을 붙여 두면 완성 화면이 찍힙니다.
- `--url 3=https://…`: 한 장씩 지정합니다(여러 번 사용 가능).
- `--image 3=그림.png`: 대체 그림을 직접 지정합니다.
- `--box 50,0,50,100`: 슬라이드 일부에만 둡니다(왼쪽, 위, 너비, 높이를 %로). 기본값은 전체입니다.
- `--manifest`에는 실제로 설치한 추가 기능의 매니페스트를 줍니다. 그 안의 id로 연결됩니다.

**수동:** PowerPoint에서 **삽입 → 추가 기능 → 내 추가 기능**(Windows는 "개발자 추가 기능" 탭)에서 Live Slide를 고르고, 주소를 넣은 뒤 크기를 맞춥니다.
주소는 파일에 저장되고, 편집 화면에서 왼쪽 위 **주소 바꾸기**로 고칩니다.

### 5. 발표

- **인터넷이 필요합니다.** 오프라인이면 대체 그림이 보입니다.
- 처음 열 때 몇 초 걸릴 수 있습니다. 시작 전에 슬라이드쇼를 한 바퀴 돌려 두면 빠릅니다.
- 웹 화면을 클릭한 뒤에도 클리커·방향키·스페이스는 다음/이전 장으로 넘어갑니다(템플릿 기준). Esc는 웹 화면 밖을 한 번 클릭한 뒤 누르세요.
- 페이지에서 직접 다음 장으로 넘기기: `parent.postMessage({ type: 'live-slide', action: 'next' }, '*')` (`'prev'`도 가능).

## 다른 사람에게 보내기

- **PPTX만 보내면** 받는 사람 PowerPoint에는 **대체 그림**이 보입니다(파일은 정상).
- **살아 움직이게 하려면** 설치 파일(`install-windows.cmd` 또는 `install-mac.command`와 `manifest.xml`)을 같이 보내서 한 번 실행하게 합니다.
- 가장 확실한 공유는 **슬라이드 주소(https 링크)를 같이 주는 것**입니다. 브라우저에서 바로 열립니다.

## 끊김 없는 홍보 영상 만들기

PowerPoint 슬라이드쇼를 화면 녹화하면 끊깁니다. **PowerPoint가 추가 기능 화면을 초당 15장 정도만** 내보내기 때문이라, 어떤 녹화 프로그램을 써도 마찬가지입니다.
대신 페이지를 **화면 없는 브라우저에서 1/60초씩 한 장씩 그려 찍습니다.** 컴퓨터 속도와 상관없이 매끄러운 60fps가 나옵니다.

```
node tools/render_frames.mjs https://아이디.github.io/저장소/slides/01/ 6 slide01.mp4
```

- 템플릿 페이지는 그대로 됩니다(`?rec=step`과 `window.__liveStep()`을 템플릿이 제공).
- 직접 만든 런타임이면 `--step "내함수()"`와 `--ready "준비됐는지()"`로 알려 줍니다.
- 장면 영상들을 ffmpeg로 이어 붙이고(`concat`), 배속(`setpts`)과 음악을 입히면 됩니다.

## 문제 해결

| 증상 | 원인과 해결 |
|---|---|
| 슬라이드 자리에 그림만 보이고 안 움직임 | 추가 기능 미설치, 또는 매니페스트 id가 PPTX에 넣은 id와 다름 → 같은 매니페스트로 설치·삽입 |
| 하얗거나 까만 빈 화면 | 주소가 https가 아님 / 사이트가 프레임을 막음(`X-Frame-Options`) / 페이지가 0×0에서 크기를 재다 오류 → 템플릿 런타임 사용 |
| 일부 장만 비어 있음 | 캔버스를 0 크기로 그리다 예외가 나서 루프가 멈춤 → 루프 안 오류 처리(템플릿 방식) |
| 돌아왔더니 애니메이션이 이상한 중간 상태 | 숨겨진 채 등장 효과가 끊김 → `onEnter`에서 처음부터 다시 재생 |
| 클리커가 안 먹음 | 웹 화면이 키를 가져감 → 템플릿처럼 키를 `postMessage`로 넘기기 |
| 글자가 다른 글꼴로 보임 | 글꼴을 같은 사이트에 올리고 `@font-face`로 불러오기 |
| 회사 PC에서만 안 됨 | 추가 기능·외부 사이트 차단 정책 → 대체 그림으로 발표하거나 관리자에게 문의 |

## 시험한 범위

- **Windows PowerPoint 2021(데스크톱)**: 레지스트리 설치, `embed.py` 방식의 자동 삽입, 슬라이드쇼 재생, 클리커 전달, 페이지에서 다음 장 넘기기를 이 저장소의 덱(`Viva Magenta Live`)으로 확인했습니다.
- `embed.py`로 만든 파일은 Office 스키마 검사를 통과했고, PowerPoint가 라이브 개체로 인식하는 것을 확인했습니다.
- **Mac·PowerPoint 웹** 설치는 Microsoft 공식 사이드로드 방식을 따랐지만, 이 키트로 직접 시험하지는 않았습니다.
