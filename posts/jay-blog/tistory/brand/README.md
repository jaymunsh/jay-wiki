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

## 스킨에 넣을 자리 (미리보기만, 스킨은 바꾸지 않았다)

1. **사이드바 블로그 이름 옆** — 스킨이 이미 `[##_image_##]`(블로그 이미지)를 보여 준다. 블로그 이미지를 `logo-light-512.png` 로 바꾸면 스킨 수정 없이 구름이 나온다.
   `preview-sidebar-light.png`, `preview-sidebar-dark.png`
2. **작업물 카드** — 「작업물」 글자 앞에 18px 구름. 카테고리 목록 끝의 카드가 블로그 고유 자리로 읽힌다.
   같은 캡처의 카드 부분
3. **글 끝 표시** — 본문과 태그 사이에 가는 선 + 28px 구름. 글이 끝났다는 표시이자 블로그 서명이다.
   `preview-post-endmark.png`

2·3번은 `skin.html` 에 `<img>` 한 줄과 `style.css` 몇 줄이면 된다. 그림은 스킨 `images/` 에 넣어 `./images/…` 로 부른다.
