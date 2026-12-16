#!/usr/bin/env node
// 티스토리 「작업물」 페이지 초안을 만든다 → export/pages/works.html (HTML 모드에 그대로 붙인다)
//
//   node posts/jay-blog/tistory/pages.mjs
//
// 목록의 정본은 web/src/lib/worksCatalog.ts(운영 블로그 /works 와 같은 20개)다.
// 소개 글 링크는 export/queue.json 에 tistory_url 이 있으면 그 주소로, 없으면 옛 주소(blog.leneu.cloud)로 건다.
// 글을 옮길 때마다 다시 돌리면 옛 주소가 티스토리 주소로 바뀐다. 카드마다 data-old-url 로 옛 주소를 남긴다.
// 개인정보 처리방침(export/pages/privacy.html)은 손으로 쓴 문서라 이 스크립트가 만들지 않는다.
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../..');
const OLD_BLOG = 'https://blog.leneu.cloud';
// 그림과 앱은 위키 주소로 건다. blog.leneu.cloud 는 나중에 티스토리로 301 되므로 거기 걸면 깨진다.
const ASSET_HOST = 'https://portfolio.leneu.cloud';
const TISTORY = 'https://jaymunsh.tistory.com';

registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx);
    } catch (e) {
      if (spec.startsWith('.')) return next(`${spec}.ts`, ctx);
      throw e;
    }
  },
});
const { WORKS, WORK_CATEGORIES } = await import(pathToFileURL(join(ROOT, 'web/src/lib/worksCatalog.ts')).href);
const queue = Object.fromEntries(JSON.parse(readFileSync(join(HERE, 'export/queue.json'), 'utf8')).map((q) => [q.old_id, q]));

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (url) => (!url ? '' : /^https?:/.test(url) ? url : url === '/' ? TISTORY : ASSET_HOST + url);

let linked = 0;
let total = 0;
// 그림은 스킨 images/work-<slug>.png 로 싣는다(--thumbs 가 만든다). 표에는 파일 이름만 적는다.
// 하위 폴더는 쓰지 않는다. 티스토리 스킨 업로드가 폴더를 받는지 확인하지 못했다.
const thumbName = (w) => (w.image ? `work-${w.slug}.png` : '');

/**
 * 본문은 표다. 티스토리 에디터는 div·class·외부 img 를 지우지만 표와 링크는 남긴다(2026-12-02 실제 페이지로 확인).
 * 스킨의 script.js 가 이 표를 카드 그리드로 바꾼다. 오너는 에디터에서 행을 고치면 된다.
 * 열: 그림 | 이름 | 분류 | 설명 | 작업물 | 소개 글
 */
function row(w) {
  const oldId = Number(/^\/(\d+)\//.exec(w.articleHref ?? '')?.[1]);
  const oldUrl = w.articleHref ? OLD_BLOG + w.articleHref : '';
  const newUrl = queue[oldId]?.tistory_url || '';
  if (oldUrl) total += 1;
  if (newUrl) linked += 1;
  const article = oldUrl ? `<a href="${esc(newUrl || oldUrl)}" data-old-url="${esc(oldUrl)}">글 보기</a>` : '';
  const app = w.href ? `<a href="${esc(abs(w.href))}">${esc(w.source)}</a>` : '';
  return `<tr><td>${thumbName(w)}</td><td>${esc(w.title)}</td><td>${esc(w.kind)}</td><td>${esc(w.description)}</td><td>${app}</td><td>${article}</td></tr>`;
}

// 카테고리 안에서는 소개 글이 최근인 순서(운영 /works 와 같다). 소개 글이 없으면 뒤로.
const when = (w) => queue[Number(/^\/(\d+)\//.exec(w.articleHref ?? '')?.[1])]?.published_at ?? '';
const sections = WORK_CATEGORIES.map((cat) => {
  const list = WORKS.filter((w) => w.category === cat.slug).sort((a, b) => when(b).localeCompare(when(a)));
  if (!list.length) return '';
  return `<h2>${esc(cat.label)} (${list.length})</h2>
<table>
<tr><td>그림</td><td>이름</td><td>분류</td><td>설명</td><td>작업물</td><td>소개 글</td></tr>
${list.map(row).join('\n')}
</table>`;
}).filter(Boolean);

const html = `<!-- 티스토리 HTML 모드에 그대로 붙인다. 제목 칸: 작업물
     node posts/jay-blog/tistory/pages.mjs 로 다시 만든다. 소개 글 ${linked}/${total}개가 티스토리 주소로 연결됨
     표의 첫 줄(그림·이름·분류·설명·작업물·소개 글)을 지우거나 바꾸면 스킨이 카드로 바꾸지 못한다.
     그림 칸: 스킨 images/ 의 파일 이름(work-*.png), 또는 에디터로 올린 그림 -->
<p class="post-summary">만들어 둔 작업물 ${WORKS.length}개를 유틸리티·서비스·콘텐츠·게임으로 묶었습니다.</p>
${sections.join('\n\n')}
`;
writeFileSync(join(HERE, 'export/pages/works.html'), html);
console.log(`작업물 ${WORKS.length}개 → export/pages/works.html (소개 글 ${linked}/${total}개 티스토리 주소)`);

// --thumbs: 썸네일 원본(저장소)을 최대 320px PNG 로 바꿔 skin/images/work-*.png 로 둔다.
// SVG·WebP 도 PNG 로 굳힌다. 티스토리 스킨 업로드가 받는 형식을 확인하지 못해서다.
if (process.argv.includes('--thumbs')) {
  const { existsSync, rmSync } = await import('node:fs');
  const assets = JSON.parse(readFileSync(join(HERE, 'wiki-assets.json'), 'utf8'));
  const source = (img) => {
    const wiki = /^\/api\/wiki-assets\/([0-9a-f-]{36})/.exec(img);
    const file = wiki ? assets[wiki[1]] : join('web/public', img);
    if (!file || !existsSync(join(ROOT, file))) throw new Error(`썸네일 원본이 저장소에 없다: ${img}`);
    return join(ROOT, file);
  };
  // 빈 페이지(about:blank)는 file:// 그림을 못 읽는다. 데이터 URL 로 넣는다
  const MIME = { '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
  const dataUrl = (file) => `data:${MIME[file.slice(file.lastIndexOf('.')).toLowerCase()]};base64,${readFileSync(file).toString('base64')}`;
  const dir = join(HERE, 'skin/images');
  rmSync(join(dir, 'works'), { recursive: true, force: true });
  const { chromium } = await import(pathToFileURL(join(ROOT, 'web/node_modules/playwright/index.mjs')).href);
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const w of WORKS.filter((x) => x.image)) {
    await page.setContent(`<html><body style="margin:0;background:transparent"><img id="i" src="${dataUrl(source(w.image))}" style="display:block;max-width:320px;max-height:320px;width:auto;height:auto${/\.svg$/.test(w.image) ? ';width:320px' : ''}"></body></html>`);
    await page.waitForFunction(() => document.getElementById('i').complete);
    await page.locator('#i').screenshot({ path: join(dir, thumbName(w)), omitBackground: true });
  }
  await browser.close();
  console.log(`썸네일 ${WORKS.filter((x) => x.image).length}개 → skin/images/work-*.png`);
}
