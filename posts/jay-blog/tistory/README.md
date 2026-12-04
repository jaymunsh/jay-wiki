# jay-blog → 티스토리 이전 1단계

blog.leneu.cloud 의 글 128편과 화면을 티스토리(https://jaymunsh.tistory.com)에 올릴 수 있는 형태로 만들었다.
**여기까지는 아무것도 올리지 않았다.** 티스토리 Open API 가 종료돼 글은 손으로, 또는 브라우저 에이전트로 붙여 넣는다
([EGO_BROWSER_GUIDE.md](EGO_BROWSER_GUIDE.md)).
글은 운영 공개 API 에서 읽는다(GET 만). 저장소의 `posts/jay-blog/posts` 사본은 24편이 없고 11편이 운영과 달랐다.
옛 블로그(blog.leneu.cloud)의 301 연결은 다음 단계다.

| 파일 | 무엇 |
|---|---|
| `jay-blog-tistory-skin.zip` | 스킨 등록에 올릴 묶음. `skin/` 의 내용 그대로다 |
| `skin/` | `skin.html`·`style.css`·`index.xml`·`images/script.js`. 화면 원본은 `web/src/app/styles/{tokens,blog,prose}.css` |
| `export/index.html` | **붙여 넣기 작업대.** 브라우저로 열면 글마다 제목·카테고리·태그·요약·그림 목록·본문 HTML 과 복사 단추가 있다 |
| `export/posts.csv` | 옛 주소 ↔ 새 글 짝 표. `tistory_url` 은 `queue.json` 에서 채워진다 (나중에 301 에 쓴다) |
| `export/queue.json` | 올릴 순서(원래 발행일 순)와 `status`(pending/in_progress/published/failed)·`tistory_url`. 다시 만들어도 이 두 칸은 지켜진다 |
| `export/posts/NNN-slug/` | 글 한 편: `meta.json`·`body.html`·`body.md`·`images/N.*`. `images/` 는 커밋하지 않는다(`--per-post` 로 다시 만든다) |
| `category-map.json`, `fable-category-assign.tsv` | 티스토리 카테고리 8칸과 글별 배정표(2026-12-02 오너 확정). 표의 옛 이름은 `rename` 으로 고친다 |
| `export/pages/` | 티스토리 페이지 초안: `works.html`(작업물 표, 스킨이 카드로 그린다. `pages.mjs` 로 다시 만든다), `privacy.html`(개인정보 처리방침) |
| `wiki-assets.json` | 운영 그림 id ↔ 저장소 파일. `convert.mjs` 가 sha256 으로 짝지은 결과 |
| `preview/*.png` | 스킨을 샘플 글로 채운 미리보기 스크린샷 |

## 다시 만들기

```bash
(cd web && npm ci)                                   # 본문은 블로그와 같은 렌더러로 만든다
node posts/jay-blog/tistory/convert.mjs --per-post   # export/ 갱신 + 글 폴더·그림 사본·queue
node posts/jay-blog/tistory/pages.mjs --thumbs       # 작업물 표 + 썸네일 20개(skin/images/work-*.png)
node posts/jay-blog/tistory/preview.mjs --shot       # preview/ 갱신 (mermaid 를 CDN 에서 받는다)
cd posts/jay-blog/tistory/skin && zip -qrX ../jay-blog-tistory-skin.zip index.xml skin.html style.css preview*.* images
```

## 오너가 할 순서

1. **스킨 등록.** 관리 → 꾸미기 → 스킨 변경 → 스킨 등록에 `jay-blog-tistory-skin.zip` 을 올리고 저장 → 적용.
   관리 → 꾸미기 → 메뉴/사이드바는 기본값으로 둔다. 홈 화면은 「글 목록」으로 둔다.
   예전 글(dev_leneu 시절)은 그대로 남는다. 스킨을 바꿔도 글은 안 바뀐다.
2. **카테고리는 하위 칸 없는 8칸(2026-12-02 적용).** 리서치 / 개발 실험 / 프로젝트 / 운영 기록 / 시나리오 / 도구·환경 / 공부 기록 / 일상·후기.
   글마다 들어갈 칸은 `fable-category-assign.tsv` 가 정하고 `meta.json`·`queue.json`·`posts.csv` 의 `tistory_category` 에 적힌다.
3. **글 주소 형식은 「숫자」로 둔다.** 관리 → 블로그 → 주소 설정. 짝 표가 옛 id → 새 번호로 단순해진다.
4. **글 붙여 넣기.** `export/index.html` 을 열고 위에서부터(원래 발행 순서, 오래된 글 먼저) 한 편씩:
   1. 글쓰기 → 오른쪽 위 「기본모드」를 **HTML** 로 바꾼다
   2. 「본문 복사」 → 붙여 넣기. 제목·태그도 복사 단추로, 카테고리는 고른다
   3. **주황 점선 문단(📷 여기 그림 N)** 마다 그 문단을 지우고, 커서를 그 자리에 둔 채 첨부 → 사진으로
      N번째 그림을 올린다. `--per-post` 로 만든 `export/posts/<글>/images/N.*` 이 그 파일이다
   4. **HTML 모드인 채로 발행한다.** 기본모드로 되돌리면 에디터가 표·도표 마크업을 고칠 수 있다
   5. 발행된 주소를 `export/queue.json` 의 `tistory_url` 에 적고 `status` 를 `published` 로 바꾼다
   - 본문 첫 문단(요약)은 스킨이 제목 아래로 옮기고, 목차와 mermaid 도표는 스킨이 그린다.
   - 글 안의 옛 글 링크는 `queue.json` 에 `tistory_url` 이 있으면 그 주소로, 없으면 `https://blog.leneu.cloud/<id>/<slug>` 로 둔다. 후자는 `convert.mjs` 가 목록으로 찍는다. 글을 올린 뒤 다시 돌리면 다음 글부터 새 주소가 들어간다.
5. **검색 등록.** Google Search Console 에 `https://jaymunsh.tistory.com` 을 URL 접두어 속성으로 추가하고,
   소유 확인용 메타 태그는 관리 → 플러그인의 메타 태그 등록(또는 스킨 편집 → HTML 의 `<head>`)에 넣는다.
   사이트맵은 `https://jaymunsh.tistory.com/sitemap.xml`, RSS 는 `/rss`. 네이버 서치어드바이저도 같은 방식이다.
6. **애드센스 신청 전 준비.**
   - 「소개」 글과 「개인정보처리방침」 글을 공지로 올린다. blog.leneu.cloud 의 처리방침은 자체 서버 기준
     (IP 해시·jw_src 쿠키)이라 그대로 쓰면 틀린다. 티스토리(카카오)가 처리하는 정보와 애드센스(구글)
     광고 쿠키를 적은 새 판을 `export/pages/privacy.html` 에 만들어 두었다(문의는 방명록으로 받는다. 스킨에 방명록 화면을 넣었다).
   - 글이 충분히 올라간 뒤 관리 → 수익 → 애드센스 연동으로 신청한다.
   - 광고 자리: 홈·목록 위아래는 `[##_revenue_list_upper_##]`/`[##_revenue_list_lower_##]` 가 받는다.
     글 본문 광고는 티스토리가 `[##_article_rep_desc_##]` 안(`<!-- System - START/END -->` 자리)에 직접 넣는다.
     2026-12-02 실제 화면에서는 애드센스 연동 전이라 두 치환자 모두 비어 있었다 — 연동 승인 뒤에 보인다.
     본문 위·아래의 빈 `div.ad-slot--top`/`--bottom` 은 수동 광고 코드를 넣을 때만 쓴다.

## 작업물 페이지와 바로가기 (2026-12-02 손질)

티스토리 에디터는 붙여 넣은 HTML 에서 `div`·`class`·외부 그림을 지우고 **표와 링크만 남긴다**(실제 페이지로 확인).
그래서 작업물 페이지의 본문은 표이고, 스킨의 `script.js` 가 그 표를 카드 그리드로 바꾼다.

- 표의 첫 줄은 `그림 | 이름 | 분류 | 설명 | 작업물 | 소개 글` 이어야 한다. 머리글(`<th>`·`<thead>`)로 바꾸면 에디터가 그 줄을 지운다
- 오너가 작업물을 고치거나 더할 때는 페이지 수정 화면에서 표의 행만 고친다. 스킨을 다시 올릴 필요가 없다
- 그림 칸: 스킨 `images/` 의 파일 이름(`work-<slug>.png`, 20개 포함) 또는 그 칸에 에디터로 올린 그림
- 스킨은 티스토리 메뉴(`[##_blog_menu_##]`)를 그리지 않는다. 작업물은 카테고리 목록 끝에 같은 모양의 줄로 붙이고, 방명록·개인정보 처리방침·태그·RSS 는 사이드바 바닥에 고정 링크로 둔다

올릴 때:

1. 스킨 등록에 새 `jay-blog-tistory-skin.zip` 을 올리고 적용한다(썸네일 20개 포함 1.2MB)
2. 작업물 페이지 수정 → HTML 모드 → 본문을 `export/pages/works.html` 로 통째로 바꾸고 저장한다
3. (선택) 제목 아래 한 줄 소개는 스킨 옵션 「제목 아래 한 줄 소개」(기본 「만들고 운영하며 배운 것들」)로 바꾼다. 꾸미기 → 스킨 편집의 옵션 칸이다

## 티스토리에서 확인하지 못한 점

로컬 미리보기(`preview.mjs`)는 치환 규칙을 흉내 낸 것이다. 실제 계정에 올려서 봐야 하는 것:

- zip 을 「스킨 등록」이 한 번에 받는지. 안 받으면 파일을 하나씩 올린다 (`images/` 아래 둘은 images 칸에)
- HTML 모드에 붙인 본문의 `class`·`id`·`data-*` 와 highlight.js 의 `span` 을 에디터가 지우지 않는지.
  지워져도 목차는 스킨이 제목에서 다시 만들고, 도표는 `pre.mermaid` 가 아니어도 `code.language-mermaid` 를 찾는다.
  코드 색만 빠진다
- `[##_category_list_##]`·`[##_tag_label_rep_##]`·페이지 번호가 실제로 그리는 마크업. 스타일은 알려진 클래스
  (`tt_category`·`link_item`·`c_cnt`·`span.selected`)에 맞췄다
- 티스토리가 본문에 거는 기본 CSS(`tt_article_useless_p_margin` 의 문단 여백 0)를 스킨이 이기는지
- 댓글 영역이 스킨의 `<s_rp>` 로 그려지는지, 티스토리 자체 댓글 UI 로 바뀌는지
- 공유 미리보기: og 태그는 티스토리가 `<head>` 에 넣는다고 보고 스킨에 따로 적지 않았다. 대표 이미지는
  글의 첫 그림이라, 그림 없는 글(128편 중 87편)은 블로그 대표 이미지로 나간다
- 발행일: 티스토리는 붙여 넣는 날이 발행일이 된다. 원래 날짜를 유지하는 방법은 확인하지 못했다
