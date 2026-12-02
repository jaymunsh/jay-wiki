#!/usr/bin/env node
// posts/jay-blog/posts/**.md 를 티스토리 에디터(HTML 모드) 붙여 넣기용으로 바꾼다.
//
//   node posts/jay-blog/tistory/convert.mjs
//
// 결과:
//   export/index.html  글마다 제목·카테고리·태그·본문 HTML 을 복사 단추와 함께 한 쪽에 모은다
//   export/posts.csv   옛 주소 ↔ 새 글 짝 표. tistory_url 칸은 발행 뒤 사람이 채운다(301 용)
//   wiki-assets.json   /api/wiki-assets/<id> 그림이 저장소의 어느 파일인지. 첫 실행 때 운영에서
//                      그림을 받아 sha256 으로 짝을 짓고, 다음부터는 이 파일만 읽는다
//
// 본문은 블로그 화면과 같은 렌더러(web/src/lib/markdown.ts)로 만든다. 제목 앵커·mermaid·표가
// 지금 화면과 같은 모양으로 나온다. 그래서 web/ 에 npm ci 가 돼 있어야 한다.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../..');
const POSTS = join(ROOT, 'posts/jay-blog/posts');
const OUT = join(HERE, 'export');
const ASSET_MAP = join(HERE, 'wiki-assets.json');
const OLD_ORIGIN = 'https://blog.leneu.cloud';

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

function parse(file) {
  const raw = readFileSync(file, 'utf8');
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(raw);
  if (!m) throw new Error(`머리말이 없다: ${file}`);
  const meta = Object.fromEntries(
    m[1].split('\n').map((line) => {
      const i = line.indexOf(':');
      const value = line.slice(i + 1).trim();
      // 콜론이 든 제목은 YAML 따옴표로 감싸여 있다. 큰따옴표는 JSON 과 같은 규칙이다.
      const unquoted = /^".*"$/.test(value) ? JSON.parse(value) : /^'.*'$/.test(value) ? value.slice(1, -1).replace(/''/g, "'") : value;
      return [line.slice(0, i).trim(), unquoted];
    })
  );
  const id = Number(/\/posts\/(\d+)/.exec(meta.source ?? '')?.[1]);
  if (!id) throw new Error(`source 에서 글 id 를 못 읽었다: ${file}`);
  return { ...meta, id, tags: meta.tags ? meta.tags.split(',').map((t) => t.trim()).filter(Boolean) : [], body: m[2], file };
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
    // 저장소에 원본이 없는 그림은 null 로 남긴다. 사람이 운영에서 받아야 한다.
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

/** 블로그 화면용 HTML → 티스토리 붙여 넣기용 HTML. */
function toTistory(post, assetMap) {
  const images = [];
  const links = [];
  let html = renderMarkdownPreview(post.body);

  // 그림은 티스토리에 직접 올려야 한다. 그 자리에 눈에 띄는 표시를 남긴다.
  // 에디터가 클래스를 지워도 보이도록 인라인 스타일로 칠한다.
  html = html.replace(/(<p>)?<img src="([^"]*)" alt="([^"]*)"[^>]*>(<\/p>)?/g, (_, _open, src, alt) => {
    const n = images.length + 1;
    const file = imageFile(src.replace(/&amp;/g, '&'), assetMap);
    images.push({ n, file, src, alt });
    const where = file ?? `저장소에 없음 — ${src.startsWith('/') ? OLD_ORIGIN + src : src} 에서 받는다`;
    return `<p data-tistory-image="${n}" style="padding:12px 14px;border:2px dashed #d97706;border-radius:8px;background:#fff7ed;color:#7c2d12">📷 여기 그림 ${n}: <code>${esc(where)}</code> — 이 문단을 지우고 그 자리에 올린다. 대체 텍스트: ${alt}</p>`;
  });

  // mermaid 는 div 가 아니라 pre 로 둔다. 에디터가 div 안의 줄바꿈을 접으면 도표 문법이 깨진다.
  html = html.replace(/<div class="mermaid">([\s\S]*?)<\/div>/g, '<pre class="mermaid">$1</pre>');

  // 상대 주소는 옛 블로그를 가리킨다. 나중에 301 이 걸리면 그대로 새 글로 넘어간다.
  html = html.replace(/href="\/(?!\/)([^"]*)"/g, (_, path) => {
    const clean = path.replace(/^blog\//, '');
    const post = /^(\d+)\/([^/?#]+)/.exec(clean);
    if (post) links.push({ id: Number(post[1]), slug: decodeURIComponent(post[2]) });
    return `href="${OLD_ORIGIN}/${clean}"`;
  });

  // 요약을 본문 첫 문단으로 둔다. 티스토리는 요약 칸이 없어 목록 요약과 검색 설명을 본문 앞에서 뽑는다.
  const lede = post.summary ? `<p class="post-summary">${esc(post.summary)}</p>\n` : '';
  return { html: lede + html, images, links };
}

const posts = walk(POSTS)
  .filter((f) => f.endsWith('.md'))
  .map(parse)
  .sort((a, b) => a.id - b.id);

const wikiIds = [...new Set(posts.flatMap((p) => [...p.body.matchAll(/\/api\/wiki-assets\/([0-9a-f-]{36})/g)].map((m) => m[1])))];
const assetMap = await resolveWikiAssets(wikiIds);

const rows = posts.map((post) => ({ ...post, ...toTistory(post, assetMap) }));
mkdirSync(OUT, { recursive: true });

const header = ['old_id', 'slug', 'old_url', 'title', 'category', 'tags', 'summary', 'images', 'old_links', 'source_md', 'tistory_url'];
writeFileSync(
  join(OUT, 'posts.csv'),
  `${[header.join(','), ...rows.map((r) => [
    r.id, r.slug, `${OLD_ORIGIN}/${r.id}/${r.slug}`, r.title, r.category, r.tags.join(','), r.summary,
    r.images.map((i) => i.file ?? i.src).join(' '), r.links.map((l) => l.id).join(' '), relative(ROOT, r.file), '',
  ].map(csv).join(','))].join('\n')}\n`
);

const card = (r, i) => `
<section class="post" id="p${r.id}">
  <h2><span class="no">${i + 1}</span> ${esc(r.title)} <small>옛 id ${r.id}</small></h2>
  <dl>
    <dt>제목</dt><dd><button data-copy="t${r.id}">복사</button> <span id="t${r.id}">${esc(r.title)}</span></dd>
    <dt>카테고리</dt><dd>${esc(r.category)}</dd>
    <dt>태그</dt><dd><button data-copy="g${r.id}">복사</button> <span id="g${r.id}">${esc(r.tags.join(','))}</span></dd>
    <dt>요약</dt><dd>${esc(r.summary ?? '')}</dd>
    <dt>옛 주소</dt><dd><a href="${OLD_ORIGIN}/${r.id}/${esc(r.slug)}">${OLD_ORIGIN}/${r.id}/${esc(r.slug)}</a></dd>
    <dt>그림 ${r.images.length}</dt><dd>${r.images.length ? `<ol>${r.images.map((m) => `<li><code>${esc(m.file ?? `없음: ${m.src}`)}</code></li>`).join('')}</ol>` : '없음'}</dd>
    ${r.links.length ? `<dt>옛 글 링크</dt><dd>${r.links.map((l) => `<a href="#p${l.id}">${l.id}</a>`).join(' ')} — 티스토리 주소가 생기면 바꿔도 되고, 301 이 걸리면 그대로 둬도 된다</dd>` : ''}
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
<p>옛 id 순서(오래된 글부터)로 올린다. 에디터를 <b>HTML 모드</b>로 바꾼 뒤 본문을 붙이고, 주황 점선 문단마다 그림을 올린다. 절차는 <code>posts/jay-blog/tistory/README.md</code>.</p>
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

const unresolved = rows.flatMap((r) => r.images.filter((i) => !i.file).map((i) => `${r.slug}: ${i.src}`));
console.log(`글 ${rows.length}편, 그림 ${rows.reduce((n, r) => n + r.images.length, 0)}개, 옛 글 링크 ${rows.reduce((n, r) => n + r.links.length, 0)}개`);
console.log(`저장소에서 못 찾은 그림 ${unresolved.length}개${unresolved.length ? `\n  ${unresolved.join('\n  ')}` : ''}`);
console.log(`→ ${relative(ROOT, OUT)}/index.html, posts.csv`);
