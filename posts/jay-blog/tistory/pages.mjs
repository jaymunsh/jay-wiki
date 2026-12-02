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
function card(w) {
  const oldId = Number(/^\/(\d+)\//.exec(w.articleHref ?? '')?.[1]);
  const oldUrl = w.articleHref ? OLD_BLOG + w.articleHref : '';
  const newUrl = queue[oldId]?.tistory_url || '';
  if (oldUrl) total += 1;
  if (newUrl) linked += 1;
  const article = oldUrl
    ? `<a href="${esc(newUrl || oldUrl)}" data-old-url="${esc(oldUrl)}" style="color:#5b3df5">소개 글 →</a>`
    : '';
  const app = w.href ? `<a href="${esc(abs(w.href))}" target="_blank" rel="noopener" style="color:#0f8f84">${esc(w.source)} ↗</a>` : '';
  const fit = w.imageFit === 'contain' || w.imageSquare ? 'contain' : 'cover';
  return `<div class="work-card" style="display:flex;gap:14px;align-items:flex-start;padding:14px;border:1px solid #e5e7ee;border-radius:12px;margin:0 0 10px">
  ${w.image ? `<img src="${esc(abs(w.image))}" alt="${esc(w.imageAlt ?? w.title)}" style="width:88px;height:88px;object-fit:${fit};border-radius:10px;border:1px solid #e5e7ee;flex:none;margin:0" loading="lazy">` : ''}
  <div style="min-width:0">
    <p style="margin:0;font-size:12px;color:#626a7b">${esc(w.kind)}${w.feature ? ` · ${esc(w.feature)}` : ''}</p>
    <p style="margin:2px 0 4px;font-size:17px;font-weight:700">${esc(w.title)}${w.englishTitle ? ` <span style="font-weight:400;color:#626a7b;font-size:13px">${esc(w.englishTitle)}</span>` : ''}</p>
    <p style="margin:0 0 6px;font-size:14px;line-height:1.6">${esc(w.description)}</p>
    <p style="margin:0;font-size:13px;display:flex;gap:14px;flex-wrap:wrap">${app}${article}</p>
  </div>
</div>`;
}

// 카테고리 안에서는 소개 글이 최근인 순서(운영 /works 와 같다). 소개 글이 없으면 뒤로.
const when = (w) => queue[Number(/^\/(\d+)\//.exec(w.articleHref ?? '')?.[1])]?.published_at ?? '';
const sections = WORK_CATEGORIES.map((cat) => {
  const list = WORKS.filter((w) => w.category === cat.slug).sort((a, b) => when(b).localeCompare(when(a)));
  return list.length ? `<h2 id="${cat.slug}">${esc(cat.label)} <span style="font-weight:400;color:#626a7b">(${list.length})</span></h2>\n${list.map(card).join('\n')}` : '';
}).filter(Boolean);

const html = `<!-- 티스토리 HTML 모드에 그대로 붙인다. 제목 칸: 작업물
     node posts/jay-blog/tistory/pages.mjs 로 다시 만든다. 소개 글 ${linked}/${total}개가 티스토리 주소로 연결됨 -->
<p class="post-summary">만들어 둔 작업물 ${WORKS.length}개를 유틸리티·서비스·콘텐츠·게임으로 묶었습니다. 카드의 첫 링크는 작업물 자체, 두 번째는 소개 글입니다.</p>
${sections.join('\n\n')}
`;
writeFileSync(join(HERE, 'export/pages/works.html'), html);
console.log(`작업물 ${WORKS.length}개 → export/pages/works.html (소개 글 ${linked}/${total}개 티스토리 주소)`);
