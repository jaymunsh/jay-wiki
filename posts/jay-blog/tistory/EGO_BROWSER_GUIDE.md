# 에고 브라우저로 티스토리에 글 옮기기

글 128편을 에이전트가 한 편씩 티스토리(https://jaymunsh.tistory.com)에 올리고, 사람은 확인만 한다.

## 에고 브라우저가 무엇인가

**ego lite**(Citro Labs, MIT, https://github.com/citrolabs/ego-lite)라는 브라우저를 말한다. 2026-12-02에 공식 README와 문서(https://lite.ego.app/document/)로 확인한 내용은 다음과 같다.

| 항목 | 내용 |
|---|---|
| 정체 | 사람과 AI 에이전트가 같이 쓰는 Chromium 브라우저(macOS·Windows) |
| 지시하는 법 | Claude Code·Codex 같은 에이전트 CLI에서 `/ego-browser <할 일>`이라고 쓴다. 에이전트는 `ego-browser` 스킬로 브라우저를 조작한다 |
| 작업 공간 | 에이전트는 자기 **Space**(분리된 작업 공간)에서 일한다. 사람의 탭은 건드리지 않는다. Space 버튼으로 지켜보거나 넘겨받을 수 있다 |
| 로그인 | 처음 실행할 때 Chrome 데이터를 옮기면 기존 로그인을 그대로 쓴다 |
| 확인하지 못한 것 | 티스토리 에디터의 사진 첨부 창에 로컬 파일을 넣는 동작. 공식 문서에 이력서 업로드 예시는 있으나 티스토리에서는 시험하지 않았다 |

설치: 앱을 받거나 `npx skills add citrolabs/ego-lite`를 실행한다. 이 저장소 루트에서 에이전트를 띄워야 `posts/jay-blog/tistory/export/`를 읽을 수 있다.

## 1. 준비 (사람이 한다)

- [ ] **카카오 로그인은 사람이 직접 한다.** ego lite에서 jaymunsh.tistory.com 관리 화면에 로그인해 둔다. 에이전트에게 비밀번호를 주지 않는다
- [ ] 스킨이 적용됐는지 본다(README 1번). 블로그 홈이 jay-blog 모양이면 된다
- [ ] 관리 → 블로그 → 주소 설정에서 글 주소를 **숫자**로 둔다
- [ ] 카테고리가 새 구조로 만들어져 있는지 본다(2026-12-02 적용됨). 글마다 들어갈 곳은 `meta.json`의 `tistory_category`이고, 규칙은 `category-map.json`에 있다

  | 상위 | 하위 | 옮길 글 수 |
  |---|---|---|
  | 리서치 | AI 모델 · AI 도구 | 35 · 7 |
  | AI 실험 | — | 16 |
  | 프로젝트 | 개인 · 팀 | 21 · 3 |
  | 개발 노트 | 운영·인프라 · Java·Spring · 웹·앱 · DB·네트워크 | 15 · 2 · 3 · 1 |
  | 도구·환경 | Mac · Windows · 개발 도구 · NAS | 1 · 0 · 6 · 0 |
  | 시나리오 | — | 18 |
  | 공부 기록 | 알고리즘 · CS·자격증 | 0 · 0 |
  | 리뷰·일상 | — | 0 |

  `tistory_category`는 `상위/하위` 형식이다(예: `리서치/AI 모델`). 하위가 없는 카테고리는 `AI 실험`·`시나리오`처럼 이름만 있다.

- [ ] 글 폴더를 만든다. 그림 사본은 커밋하지 않았으므로 한 번 돌려야 한다

  ```bash
  (cd web && npm ci)
  node posts/jay-blog/tistory/convert.mjs --per-post
  ```

  `export/queue.json`의 `status`와 `tistory_url`은 다시 돌려도 지워지지 않는다.

### 글 한 편이 든 폴더

```
export/posts/051-github-actions-2000-minutes-retrospective/
  meta.json   제목·카테고리·태그·요약·원래 발행일(KST)·그림 목록
  body.html   HTML 모드에 붙일 본문
  body.md     마크다운 모드용(HTML이 안 될 때만)
  images/1.png, 2.webp …   본문의 「📷 여기 그림 N」 = images/N.*
```

그림 자리는 `<p data-tistory-image="N" …>📷 여기 그림 N</p>`이다. 128편 중 41편에 그림이 있고, 모두 158개다.

## 2. 에이전트에게 붙여 넣을 지시문

처음에는 아래 지시문의 `한 편만`을 그대로 두고 돌린다. 사람이 확인한 뒤에 `N편`으로 바꾼다.

```text
/ego-browser 티스토리(https://jaymunsh.tistory.com)에 jay-blog 글을 옮긴다. 이번에는 한 편만 한다.

규칙
- 작업 목록은 posts/jay-blog/tistory/export/queue.json 이다. order 순서로 status 가 "pending" 인 첫 글을 고른다.
  "published" 나 "in_progress" 인 글은 절대 다시 올리지 않는다.
- 시작하기 전에 그 글의 status 를 "in_progress" 로 바꿔 저장한다.
- 로그인이 풀려 있으면 멈추고 나에게 알린다. 로그인은 내가 한다.
- 어느 단계든 예상과 다르면(버튼이 없다, 업로드가 실패한다, 그림 수가 안 맞는다) 발행하지 말고
  임시저장한 뒤 status 를 "failed", note 에 이유를 적고 멈춘다.

한 편 처리 순서
1. queue 의 dir 폴더에서 meta.json 과 body.html 을 읽는다.
2. https://jaymunsh.tistory.com/manage/newpost 를 연다.
3. 에디터 오른쪽 위 모드 메뉴를 「HTML」로 바꾼다.
4. 제목 = meta.title. 카테고리 = meta.tistory_category. "리서치/AI 모델"이면 카테고리 목록에서 상위 「리서치」 아래의 「AI 모델」을 고른다. "AI 실험"처럼 / 가 없으면 상위 칸을 그대로 고른다.
   meta.category(옛 블로그 이름)는 쓰지 않는다.
5. 본문 칸에 body.html 전체를 붙여 넣는다.
6. 그림: meta.images 의 n 을 1부터 차례로 처리한다.
   본문에서 data-tistory-image="n" 문단을 찾아 그 문단을 지우고, 커서를 그 자리에 둔 채
   첨부 → 사진으로 폴더의 images/n.* 파일을 올린다. 올라간 그림 코드가 그 자리에 들어갔는지 본다.
   끝나면 본문에 data-tistory-image 가 하나도 남지 않아야 한다.
7. 태그 = meta.tags 를 하나씩 입력한다.
8. 발행 설정: 공개. 대표 이미지는 첫 그림(그림이 없으면 비워 둔다).
   (예약 발행을 쓰라고 하면 내가 준 시각으로 예약한다.)
9. HTML 모드인 채로 발행한다. 기본모드로 되돌리지 않는다.
10. 발행된 글 주소를 열어 아래를 확인하고 queue 의 status 를 "published", tistory_url 을 그 주소로 저장한다.
    - 제목과 카테고리가 맞다
    - 본문의 그림 수 = meta.images 개수
    - 목차가 보이고(제목 3개 이상인 글), 코드 블록과 도표가 깨지지 않았다
11. 한 줄로 보고한다: order, old_id, 제목, tistory_url, 그림 수, 이상한 점.
```

## 3. 속도와 안전

| 규칙 | 이유 |
|---|---|
| 첫 1편을 올린 뒤 **사람이 화면을 보고** 다음으로 간다 | 에디터가 HTML을 어떻게 바꾸는지 아직 확인하지 못했다 |
| 그다음 5편을 올리고 다시 본다. 이상이 없으면 하루 10편 안쪽으로 올린다 | 한꺼번에 128편을 올리면 스팸처럼 보일 수 있다. 티스토리의 하루 발행 한도는 확인하지 못했다 |
| 많이 올려야 하면 **예약 발행**으로 나눈다(예: 하루 3~5편) | 검색엔진과 애드센스 심사에는 꾸준히 올라오는 쪽이 자연스럽다 |
| 실패하면 멈춘다. 다음 글로 넘어가지 않는다 | 같은 실수가 여러 편에 퍼지지 않는다 |
| 시작 전에 queue를 본다. `in_progress`로 남은 글이 있으면 티스토리 글 목록에서 실제로 올라갔는지 사람이 확인한다 | 중간에 끊긴 글을 두 번 올리지 않는다 |
| 예전 글(dev_leneu 시절)은 수정하거나 지우지 않는다 | 이번 범위가 아니다 |

## 4. 확인 체크리스트 (편마다)

- [ ] 그림 수가 `meta.json`의 `images` 개수와 같다. 「📷 여기 그림」 문단이 남지 않았다
- [ ] 코드 블록이 한 덩어리로 보이고 줄바꿈이 살아 있다
- [ ] mermaid 도표가 그림으로 그려진다(글자로 남지 않는다)
- [ ] 목차가 본문 위에 보이고, 항목을 누르면 그 제목으로 간다
- [ ] 요약 문단이 제목 아래로 옮겨져 있다
- [ ] 본문의 링크가 `https://blog.leneu.cloud/…`로 열린다(301을 걸기 전까지는 옛 블로그로 간다)
- [ ] 카테고리가 `meta.json`의 `tistory_category`와 같고, 태그가 `tags`와 같다
- [ ] 발행일: 티스토리 날짜는 올린 날이다. 원래 날짜는 `meta.published_at`에 있다. 본문 맨 아래에 「원래 발행 YYYY-MM-DD」 한 줄을 넣을지는 첫 편을 보고 정한다

## 5. 페이지 두 개 (글 옮기기와 따로)

| 페이지 | 파일 | 할 일 |
|---|---|---|
| 작업물 | `export/pages/works.html` | 글을 옮긴 뒤 `node posts/jay-blog/tistory/pages.mjs`를 다시 돌리면 소개 글 링크가 티스토리 주소로 바뀐다. 그 뒤에 붙인다 |
| 개인정보 처리방침 | `export/pages/privacy.html` | 그대로 붙인다(문의는 방명록 링크). 애드센스 신청 전에 올라가 있어야 한다 |

둘 다 HTML 모드로 붙이고, 제목은 파일 맨 위 주석에 적힌 대로 쓴다.

## 6. 끝난 뒤

- [ ] `queue.json`에 `pending`, `in_progress`, `failed`가 남지 않았다
- [ ] `node posts/jay-blog/tistory/convert.mjs`를 다시 돌리면 `posts.csv`의 `tistory_url`이 queue에서 채워진다
- [ ] `posts.csv`를 커밋한다. 이 표(old_url → tistory_url)가 다음 단계에서 blog.leneu.cloud의 301 연결에 쓰인다
- [ ] Search Console에 사이트맵을 다시 제출한다(README 5번)
