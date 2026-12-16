# 구름 아이콘 브랜딩 시안

jay-wiki·jay-blog 로고(`web/public/icon-master-transparent.png`, 1254px 투명 PNG)를 티스토리에 옮긴 시안이다.
SVG 원본은 저장소에 없어서 이 PNG 를 원본으로 썼다. 아직 업로드하지 않았다.

| 파일 | 쓰는 곳 |
|---|---|
| `logo-light-512.png` | 블로그 이미지(프로필·공유 미리보기·구독). 배경 = 라이트 `--bg-0` `#f4f5f8`. 기본 추천 |
| `logo-dark-512.png` | 같은 자리의 다크 안. 배경 = 다크 `--bg-1` `#13141b` |
| `logo-accent-512.png` | 같은 자리의 보라 안. 배경 = 라이트 `--accent` `#5b3df5` |
| `circle-check.png` | 세 안을 원형으로 자른 모습. 아래 작은 원은 48px 크기 |
| `favicon.ico` (16·32·48) · `favicon-32x32.png` · `apple-touch-icon.png` (180) | 파비콘. 사이트에 이미 쓰는 같은 구름 파일을 그대로 복사했다 |

다시 만들 때: `python3 posts/jay-blog/tistory/brand/make.py`

| `og-1200x630.png` | 홈 og:image 용 블로그 이미지. 구름이 정중앙이라 가운데 정사각형으로 잘려도 온전하다 |

## 스킨에 넣은 것 (2026-12-03 적용, `skin/`)

- **파비콘** — 파비콘 치환자가 없어 블로그 설정에 올린 파비콘 주소를 `<link rel="icon">` 으로 건다. `apple-touch-icon` 은 `skin/images/apple-touch-icon.png`.
- **프로필** — 사이드바 프로필은 `[##_image_##]`(블로그 이미지) 대신 `skin/images/avatar.png`(기존 일러스트). 블로그 이미지는 홈 og:image 가 되므로 `og-1200x630.png` 로 바꾼다.
- **작업물 카드** — 「작업물」 앞 16px 구름 (`skin/images/cloud.png`).
- **글 끝 표시** — 본문 아래 광고 자리 다음, 태그 앞에 가는 선 + 22px 구름. 티스토리 공감 버튼은 본문 안 끝에 붙으므로 그 아래다.
- 흰 구름이 다크에서 튀지 않게 다크는 불투명도 0.6, 라이트는 0.75~0.9.

- **글 끝 블로그 소개 상자** — 티스토리 Namecard 가 블로그 이미지(가로 OG 그림)를 56px 썸네일로 넣어 찌그러진다. CSS 로 덮어 60px 원형의 `skin/images/logo-light.png` / `logo-dark.png`(구름 폭 78%)를 쓴다.
- **목록 날짜** — 티스토리는 오늘 글을 시각(13:45:43)으로 준다. `images/script.js` 가 다른 글 목록·사이드바·글 목록 날짜를 한국 시간 기준 `2026.12.03` 형식으로 맞춘다.

미리보기: `preview-namecard-light.png`, `preview-namecard-dark.png`, `preview-samecat-dates.png`(실사이트에 새 CSS·스크립트를 브라우저에서만 주입해 찍었다), `preview-sidebar-light.png`, `preview-sidebar-dark.png`, `preview-post-endmark-light.png`, `preview-post-endmark-dark.png`
