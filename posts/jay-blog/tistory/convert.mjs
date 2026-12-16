#!/usr/bin/env node
// 운영 jay-blog 의 글 전부를 티스토리 에디터 붙여 넣기용으로 바꾼다.
//
//   node posts/jay-blog/tistory/convert.mjs              # export/index.html, posts.csv
//   node posts/jay-blog/tistory/convert.mjs --per-post   # + export/posts/<id>-<slug>/, queue.json, 그림 사본
//
// 원본은 운영 공개 API(GET 만)다. 정본이 운영 DB 이고(posts/jay-blog/README.md), 저장소의
// posts/jay-blog/posts 사본은 2026-12-02 기준 24편이 없고 11편은 본문이 운영과 다르다.
// 이 API 는 조회수를 올리지 않는다(BlogController.post 가 recordView 를 부르지 않는다).
//
// 결과:
//   export/index.html   글마다 제목·카테고리·태그·본문 HTML 을 복사 단추와 함께 한 쪽에 모은다
//   export/posts.csv    옛 주소 ↔ 새 글 짝 표. tistory_url 은 queue.json 에서 가져온다(301 용)
//   export/queue.json   올릴 순서(오래된 글 먼저)와 상태. 다시 돌려도 status·tistory_url 은 지킨다
//   export/posts/NNN-slug/{meta.json, body.html, body.md, images/N.ext}  (images 는 커밋하지 않는다)
//   wiki-assets.json    /api/wiki-assets/<id> 그림이 저장소의 어느 파일인지(sha256 대조 결과 캐시)
//
// 본문 HTML 은 블로그 화면과 같은 렌더러(web/src/lib/markdown.ts)로 만든다. web/ 에 npm ci 가 필요하다.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../..');
const OUT = join(HERE, 'export');
const ASSET_MAP = join(HERE, 'wiki-assets.json');
const QUEUE = join(OUT, 'queue.json');
const API = 'https://portfolio.leneu.cloud/api/bff/blog';
const OLD_ORIGIN = 'https://blog.leneu.cloud';
const PER_POST = process.argv.includes('--per-post');

// markdown.ts 는 './toc' 처럼 확장자 없이 부른다. 타입 제거는 node 가 하고, 확장자만 채운다.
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
const { renderMarkdownPreview } = await import(pathToFileURL(join(ROOT, 'web/src/lib/markdown.ts')).href);

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const csv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const kst = (iso) => `${new Date(iso).toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).replace(' ', 'T')}+09:00`;
const absolute = (path) => `${OLD_ORIGIN}/${path.replace(/^blog\//, '')}`;
// 옮긴 글을 가리키면 티스토리 주소. 못 옮긴 글은 옛 주소로 두고 unmovedLinks 에 남긴다(나중에 옮길 때 바뀐다).
const unmovedLinks = [];
function linkTarget(path, from) {
  const id = /^(?:blog\/)?(\d+)\/[^/?#]+/.exec(path)?.[1];
  const moved = id && queueOld[id]?.tistory_url;
  if (moved) return moved;
  if (id && from) unmovedLinks.push(`${from.id} → ${absolute(path)}`);
  return absolute(path);
}

async function getJson(path) {
  const res = await fetch(`${API}${path}`);
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  return res.json();
}

/** /api/wiki-assets/<id> → 저장소 파일. 운영 사본의 sha256 을 저장소 그림과 대조한다. */
async function resolveWikiAssets(ids) {
  const map = existsSync(ASSET_MAP) ? JSON.parse(readFileSync(ASSET_MAP, 'utf8')) : {};
  const missing = ids.filter((id) => !(id in map));
  if (missing.length === 0) return map;

  const sha = (buf) => createHash('sha256').update(buf).digest('hex');
  const local = new Map();
  for (const dir of ['posts/jay-blog/assets', 'web/public/assets']) {
    for (const f of walk(join(ROOT, dir))) local.set(sha(readFileSync(f)), relative(ROOT, f));
  }
  for (const id of missing) {
    const res = await fetch(`${OLD_ORIGIN}/api/wiki-assets/${id}`);
    // 저장소에 원본이 없는 그림은 null 로 남긴다. --per-post 가 운영에서 받는다.
    map[id] = res.ok ? (local.get(sha(Buffer.from(await res.arrayBuffer()))) ?? null) : null;
    console.log(`  그림 ${id} → ${map[id] ?? `저장소에 없음 (HTTP ${res.status})`}`);
  }
  writeFileSync(ASSET_MAP, `${JSON.stringify(Object.fromEntries(Object.entries(map).sort()), null, 2)}\n`);
  return map;
}

function imageFile(src, assetMap) {
  const wiki = /^\/api\/wiki-assets\/([0-9a-f-]{36})/.exec(src);
  if (wiki) return assetMap[wiki[1]] ?? null;
  if (src.startsWith('/assets/projects/')) {
    const moved = join('posts/jay-blog/assets', src.slice('/assets/projects/'.length));
    if (existsSync(join(ROOT, moved))) return moved;
  }
  if (src.startsWith('/') && existsSync(join(ROOT, 'web/public', src))) return join('web/public', src);
  return null;
}

// 그림 자리 표시. 사람도 보고 자동화도 data-tistory-image 로 찾는다.
// 에디터가 클래스를 지워도 보이도록 인라인 스타일로 칠한다.
const marker = (n) =>
  `<p data-tistory-image="${n}" style="padding:12px 14px;border:2px dashed #d97706;border-radius:8px;background:#fff7ed;color:#7c2d12">📷 여기 그림 ${n}</p>`;

// 원래 날짜는 본문 맨 아래에 둔다. 맨 위에 두면 티스토리가 첫 문장을 검색 설명과 목록 요약으로 쓴다.
// size14 는 티스토리 에디터의 작은 본문 크기다.
const kstDay = (iso) => kst(iso).slice(0, 10);
const originLine = (post) =>
  `<p data-ke-size="size14" class="post-origin">최초 작성: ${kstDay(post.publishedAt)} · 최종 수정: ${kstDay(post.updatedAt ?? post.publishedAt)} · blog.leneu.cloud에서 옮김</p>`;

/** 블로그 화면용 HTML → 티스토리 HTML 모드용. */
function toHtml(post, assetMap) {
  const images = [];
  const links = [];
  let html = renderMarkdownPreview(post.body);

  html = html.replace(/(<p>)?<img src="([^"]*)" alt="([^"]*)"[^>]*>(<\/p>)?/g, (_, _open, rawSrc, alt) => {
    const src = rawSrc.replace(/&amp;/g, '&');
    images.push({ n: images.length + 1, file: imageFile(src, assetMap), src, alt: alt.replace(/&quot;/g, '"').replace(/&amp;/g, '&') });
    return marker(images.length);
  });

  // 코드 언어는 pre 의 data-lang 으로 옮긴다. 티스토리 에디터는 code 의 class 와 pre 의 class 를 지우고
  // 제멋대로 추정한 언어(routeros·ruby…)를 pre class 에 붙이지만, pre 의 data-* 속성은 붙여 넣기 뒤에도 남는다
  // (2026-12-03 새 글 창에서 시험). 스킨의 highlight.js 가 이 값을 읽는다.
  html = html.replace(/<pre><code class="hljs language-([\w+#.-]+)">/g, '<pre data-lang="$1"><code>');
  // 언어 표기 없는 블록은 옛 블로그처럼 칠하지 않는다(plaintext). 표시가 없으면 스킨이 자동 감지를 하므로 남겨 둔다
  html = html.replace(/<pre><code(?: class="hljs")?>/g, '<pre data-lang="plaintext"><code>');

  // 표 머리줄: 티스토리 에디터는 th 가 든 줄을 표 밖 문단(「구분MVP 범위」)으로 빼낸다(2026-12-03 시험).
  // tr 의 data-* 속성은 남으므로 머리줄을 일반 td 줄로 바꾸고 data-head 로 표시한다. 스킨이 이 줄을 머리줄로 칠한다.
  html = html.replace(/<thead>\s*<tr>([\s\S]*?)<\/tr>\s*<\/thead>\s*(<tbody>)?/g, (_, cells, tbody) =>
    `<tbody><tr data-head="1">${cells.replace(/<th\b/g, '<td').replace(/<\/th>/g, '</td>')}</tr>\n${tbody ? '' : '</tbody>'}`);

  // mermaid 는 div 가 아니라 pre 로 둔다. 에디터가 div 안의 줄바꿈을 접으면 도표 문법이 깨진다.
  html = html.replace(/<div class="mermaid">([\s\S]*?)<\/div>/g, '<pre class="mermaid">$1</pre>');

  // 접기: 티스토리 에디터는 details·summary 를 지워 내용을 펼친 채로 둔다. div 의 data-* 는 남으므로
  // <div data-fold="요약">내용</div> 으로 옮기고, 스킨이 화면에서 details 로 되돌린다.
  // 안쪽부터 바꿔 중첩을 처리한다. 요약 안의 태그는 버리고 글자만 남긴다(속성 값이라 HTML 을 못 담는다).
  const fold = /<details(\s+open(?:="[^"]*")?)?\s*>\s*<summary>((?:(?!<\/summary>)[\s\S])*)<\/summary>((?:(?!<details[\s>])[\s\S])*?)<\/details>/;
  while (fold.test(html)) {
    html = html.replace(fold, (_, open, sum, inner) => {
      const label = sum.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
      return `<div data-fold="${esc(label)}"${open ? ' data-fold-open="1"' : ''}>${inner}</div>`;
    });
  }

  // 옛 블로그 글 링크는 이미 옮긴 글이면 티스토리 주소로, 아니면 옛 주소로 두고 경고한다(301 이 걸리면 넘어간다).
  html = html.replace(/href="(?:\/(?!\/)|https:\/\/blog\.leneu\.cloud\/)([^"]*)"/g, (_, path) => {
    const old = /^(?:blog\/)?(\d+)\/([^/?#]+)/.exec(path);
    if (old) links.push(Number(old[1]));
    return `href="${linkTarget(path, post)}"`;
  });

  // 요약을 본문 첫 문단으로 둔다. 티스토리는 요약 칸이 없어 목록 요약과 검색 설명을 본문 앞에서 뽑는다.
  const lede = post.summary ? `<p class="post-summary">${esc(post.summary)}</p>\n` : '';
  return { html: `${lede}${html}\n${originLine(post)}`, images, links };
}

/** 마크다운 모드용. 코드 펜스 밖의 그림만 표시로 바꾼다 — HTML 쪽 번호와 같은 순서다. */
function toMarkdown(post) {
  let n = 0;
  let fence;
  const lines = post.body.replace(/^\s*#[ \t]+[^\n]*(\n|$)/, '').split('\n').map((line) => {
    const f = /^\s*(```|~~~)/.exec(line)?.[1];
    if (f) fence = fence ? (fence === f ? undefined : fence) : f;
    if (fence || f) return line;
    return line
      .replace(/!\[[^\]]*\]\([^)\s]+(?:\s+"[^"]*")?\)/g, () => marker(++n))
      .replace(/\]\((?:\/(?!\/)|https:\/\/blog\.leneu\.cloud\/)([^)\s]*)/g, (_, path) => `](${linkTarget(path)}`);
  });
  const lede = post.summary ? `<p class="post-summary">${esc(post.summary)}</p>\n\n` : '';
  return { md: `${lede}${lines.join('\n').trim()}\n\n${originLine(post)}\n`, count: n };
}

async function copyImages(dir, images) {
  const failed = [];
  rmSync(join(dir, 'images'), { recursive: true, force: true });
  mkdirSync(join(dir, 'images'), { recursive: true });
  for (const img of images) {
    if (img.file) {
      copyFileSync(join(ROOT, img.file), join(dir, 'images', `${img.n}${extname(img.file).toLowerCase()}`));
      continue;
    }
    // 저장소에 없는 그림은 운영에서 받는다(GET 만)
    const url = img.src.startsWith('/') ? OLD_ORIGIN + img.src : img.src;
    const res = await fetch(url).catch(() => null);
    if (!res?.ok) {
      failed.push(url);
      continue;
    }
    const type = res.headers.get('content-type') ?? '';
    const ext = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif', 'image/svg+xml': '.svg' }[type.split(';')[0]] ?? (extname(new URL(url).pathname) || '.bin');
    writeFileSync(join(dir, 'images', `${img.n}${ext}`), Buffer.from(await res.arrayBuffer()));
    img.downloaded = url;
  }
  return failed;
}

// ---- 운영에서 읽기 ----
const list = await getJson('/posts');
const posts = [];
// 올릴 순서 = 원래 발행 순서(오래된 글 먼저). id 순서와 몇 편 어긋난다.
for (const summary of list.sort((a, b) => a.publishedAt.localeCompare(b.publishedAt) || Number(a.id) - Number(b.id))) {
  const p = await getJson(`/posts/${summary.id}`);
  posts.push({ ...p, id: Number(p.id), tags: p.tags ?? [] });
}

const wikiIds = [...new Set(posts.flatMap((p) => [...`${p.body}\n${p.coverImageUrl ?? ''}`.matchAll(/\/api\/wiki-assets\/([0-9a-f-]{36})/g)].map((m) => m[1])))];
const assetMap = await resolveWikiAssets(wikiIds);

const queueOld = existsSync(QUEUE) ? Object.fromEntries(JSON.parse(readFileSync(QUEUE, 'utf8')).map((q) => [q.old_id, q])) : {};
const pad = (id) => String(id).padStart(3, '0');
// 티스토리 카테고리. 글별 배정은 fable-category-assign.tsv(jayblog 행), 이름 고침과 허용 목록은 category-map.json
const CATS = JSON.parse(readFileSync(join(HERE, 'category-map.json'), 'utf8'));
const ASSIGN = Object.fromEntries(
  readFileSync(join(HERE, CATS.assign), 'utf8').split('\n').map((line) => line.split('\t'))
    .filter(([source]) => source === 'jayblog').map(([, id, , label]) => [Number(id), CATS.rename[label.trim()] ?? label.trim()])
);
function tistoryCategory(post) {
  const label = ASSIGN[post.id];
  if (!CATS.labels.includes(label)) throw new Error(`티스토리 카테고리를 못 정했다: ${post.id} ${post.title} -> ${label}`);
  return label;
}

const rows = posts.map((post) => ({
  ...post,
  ...toHtml(post, assetMap),
  dir: `posts/${pad(post.id)}-${post.slug}`,
  oldUrl: `${OLD_ORIGIN}/${post.id}/${post.slug}`,
  publishedAt: kst(post.publishedAt),
  tistoryUrl: queueOld[post.id]?.tistory_url ?? '',
  tistoryCategory: tistoryCategory(post),
}));
mkdirSync(OUT, { recursive: true });

// ---- 글마다 폴더 ----
const failures = [];
if (PER_POST) {
  for (const r of rows) {
    const dir = join(OUT, r.dir);
    mkdirSync(dir, { recursive: true });
    const { md, count } = toMarkdown(r);
    if (count !== r.images.length) failures.push(`${r.dir}: body.md 그림 ${count}개 ≠ body.html ${r.images.length}개`);
    failures.push(...(await copyImages(dir, r.images)).map((url) => `${r.dir}: 그림을 못 받았다 ${url}`));
    const cover = r.coverImageUrl ? (imageFile(r.coverImageUrl, assetMap) ?? `${OLD_ORIGIN}${r.coverImageUrl}`) : null;
    writeFileSync(join(dir, 'body.html'), `${r.html}\n`);
    writeFileSync(join(dir, 'body.md'), md);
    writeFileSync(
      join(dir, 'meta.json'),
      `${JSON.stringify({
        title: r.title, category: r.categoryName, tistory_category: r.tistoryCategory, tags: r.tags, summary: r.summary ?? '',
        old_id: r.id, slug: r.slug, old_url: r.oldUrl, published_at: r.publishedAt, updated_at: kst(r.updatedAt ?? r.publishedAt),
        images: r.images.map((i) => ({ n: i.n, file: `images/${readdirSync(join(dir, 'images')).find((f) => f.startsWith(`${i.n}.`)) ?? ''}`, source: i.file ?? i.downloaded ?? i.src, alt: i.alt })),
        cover, old_links: r.links, source: `${API}/posts/${r.id}`,
      }, null, 2)}\n`
    );
  }
  writeFileSync(
    QUEUE,
    `${JSON.stringify(rows.map((r, i) => ({
      order: i + 1, old_id: r.id, title: r.title, dir: `export/${r.dir}`, published_at: r.publishedAt,
      tistory_category: r.tistoryCategory, status: queueOld[r.id]?.status ?? 'pending', tistory_url: queueOld[r.id]?.tistory_url ?? '', note: queueOld[r.id]?.note ?? '',
    })), null, 2)}\n`
  );
}

// ---- 짝 표 ----
const header = ['old_id', 'slug', 'old_url', 'published_at', 'title', 'category', 'tistory_category', 'tags', 'summary', 'images', 'old_links', 'tistory_url'];
writeFileSync(
  join(OUT, 'posts.csv'),
  `${[header.join(','), ...rows.map((r) => [
    r.id, r.slug, r.oldUrl, r.publishedAt, r.title, r.categoryName, r.tistoryCategory, r.tags.join(','), r.summary,
    r.images.map((i) => i.file ?? i.src).join(' '), r.links.join(' '), r.tistoryUrl,
  ].map(csv).join(','))].join('\n')}\n`
);

// ---- 붙여 넣기 작업대 ----
const card = (r, i) => `
<section class="post" id="p${r.id}">
  <h2><span class="no">${i + 1}</span> ${esc(r.title)} <small>옛 id ${r.id} · ${r.publishedAt.slice(0, 10)}</small></h2>
  <dl>
    <dt>제목</dt><dd><button data-copy="t${r.id}">복사</button> <span id="t${r.id}">${esc(r.title)}</span></dd>
    <dt>카테고리</dt><dd><b>${esc(r.tistoryCategory)}</b> <small>(옛 블로그: ${esc(r.categoryName)})</small></dd>
    <dt>태그</dt><dd><button data-copy="g${r.id}">복사</button> <span id="g${r.id}">${esc(r.tags.join(','))}</span></dd>
    <dt>요약</dt><dd>${esc(r.summary ?? '')}</dd>
    <dt>옛 주소</dt><dd><a href="${esc(r.oldUrl)}">${esc(r.oldUrl)}</a></dd>
    <dt>그림 ${r.images.length}</dt><dd>${r.images.length ? `<ol>${r.images.map((m) => `<li><code>${esc(m.file ?? `운영에서 받는다: ${m.src}`)}</code></li>`).join('')}</ol>` : '없음'}</dd>
    ${r.links.length ? `<dt>옛 글 링크</dt><dd>${r.links.map((id) => `<a href="#p${id}">${id}</a>`).join(' ')} — 301 이 걸리면 그대로 둬도 된다</dd>` : ''}
    <dt>본문 HTML</dt><dd><button data-copy="b${r.id}">본문 복사</button> <textarea id="b${r.id}" readonly>${esc(r.html)}</textarea></dd>
  </dl>
</section>`;

writeFileSync(
  join(OUT, 'index.html'),
  `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>티스토리 붙여 넣기</title>
<style>
body{font:14px/1.6 -apple-system,'Apple SD Gothic Neo',sans-serif;max-width:960px;margin:0 auto;padding:16px;color:#171a21;background:#f4f5f8}
.post{background:#fff;border:1px solid #e5e7ee;border-radius:10px;padding:14px 18px;margin:14px 0}
h2{font-size:17px;margin:0 0 10px}h2 .no{color:#5b3df5;font-family:monospace}h2 small{color:#626a7b;font-weight:400}
dl{display:grid;grid-template-columns:90px 1fr;gap:6px 12px;margin:0}dt{color:#626a7b}dd{margin:0;min-width:0;overflow-wrap:anywhere}
textarea{display:block;width:100%;height:90px;margin-top:4px;font:12px monospace}
button{font:inherit;font-size:12px;padding:1px 8px;cursor:pointer}button.done{background:#16a34a;color:#fff;border-color:#16a34a}
ol{margin:0;padding-left:20px}
</style></head><body>
<h1>티스토리 붙여 넣기 — ${rows.length}편</h1>
<p>원래 발행 순서(오래된 글부터)로 올린다. 에디터를 <b>HTML 모드</b>로 바꾼 뒤 본문을 붙이고, 주황 점선 문단(📷 여기 그림 N)마다 N번째 그림을 올린다. 절차는 <code>posts/jay-blog/tistory/README.md</code>.</p>
${rows.map(card).join('\n')}
<script>
document.addEventListener('click', async (e) => {
  const id = e.target.dataset?.copy; if (!id) return;
  const el = document.getElementById(id);
  await navigator.clipboard.writeText(el.value ?? el.textContent);
  e.target.classList.add('done'); e.target.textContent = '복사됨';
});
</script>
</body></html>
`
);

console.log(`글 ${rows.length}편, 그림 ${rows.reduce((n, r) => n + r.images.length, 0)}개 (저장소에 없는 것 ${rows.reduce((n, r) => n + r.images.filter((i) => !i.file).length, 0)}개), 옛 글 링크 ${rows.reduce((n, r) => n + r.links.length, 0)}개`);
if (PER_POST) console.log(`글 폴더 ${rows.length}개, queue.json (pending ${rows.length - Object.values(queueOld).filter((q) => q.status !== 'pending').length})`);
if (unmovedLinks.length) console.log(`아직 안 옮긴 글로 가는 링크 ${unmovedLinks.length}개 (옛 주소로 둠)\n  ${[...new Set(unmovedLinks)].join('\n  ')}`);
console.log(failures.length ? `문제 ${failures.length}건\n  ${failures.join('\n  ')}` : '문제 0건');
