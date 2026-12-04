#!/usr/bin/env node
// 스킨을 티스토리에 올리기 전에 로컬에서 본다. skin.html 의 치환자를 export/ 의 실제 글로 채워
// preview/{home,post,category}.html 을 만들고, --shot 이면 스크린샷까지 찍는다.
//
//   node posts/jay-blog/tistory/convert.mjs           # export/ 가 먼저 있어야 한다
//   node posts/jay-blog/tistory/preview.mjs [--shot]
//
// 티스토리의 치환 규칙을 흉내 낼 뿐이다. 카테고리·태그 줄·댓글처럼 티스토리가 그리는 HTML 은
// 실제 모양과 다를 수 있다. 확인 못 한 점은 README 에 적었다.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../..');
const OUT = join(HERE, 'preview');
mkdirSync(OUT, { recursive: true });

const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const exportHtml = readFileSync(join(HERE, 'export/index.html'), 'utf8');
const bodyOf = (id) => unescape(new RegExp(`<textarea id="b${id}" readonly>([\\s\\S]*?)</textarea>`).exec(exportHtml)[1]);

// posts.csv 는 모든 칸이 큰따옴표로 감싸여 있다
const [head, ...lines] = readFileSync(join(HERE, 'export/posts.csv'), 'utf8').trim().split('\n');
const cols = head.split(',');
const posts = lines
  .map((line) => [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replace(/""/g, '"')))
  .map((cells) => Object.fromEntries(cols.map((c, i) => [c, cells[i]])))
  .reverse(); // 최신 글이 위

const asset = (file) => relative(OUT, join(ROOT, file));
const thumb = (p) => p.images.split(' ').filter(Boolean)[0];
const date = (p) => `2026. ${(Number(p.old_id) % 12) + 1}. ${(Number(p.old_id) % 27) + 1}.`;
// 목록·인기 글의 날짜는 티스토리가 2026.12.02 모양으로 준다
const listDate = (p) => date(p).split('. ').map((n) => n.replace('.', '').padStart(2, '0')).join('.');

/**
 * 티스토리 치환 흉내. <s_이름>…</s_이름> 은 값이 배열이면 반복, 참이면 한 번, 아니면 지운다.
 * 같은 이름이 안에 다시 나오지 않으므로 가장 가까운 닫는 태그가 짝이다.
 */
function render(tpl, scope) {
  const group = /<s_([a-z0-9_]+)>([\s\S]*?)<\/s_\1>/;
  let out = '';
  let rest = tpl;
  for (let m = group.exec(rest); m; m = group.exec(rest)) {
    out += rest.slice(0, m.index);
    const v = scope[`s_${m[1]}`];
    if (Array.isArray(v)) out += v.map((item) => render(m[2], { ...scope, ...item })).join('');
    else if (v) out += render(m[2], typeof v === 'object' ? { ...scope, ...v } : scope);
    rest = rest.slice(m.index + m[0].length);
  }
  return (out + rest).replace(/\[##_([a-z0-9_]+)_##\]/g, (_, k) => scope[k] ?? '');
}

// 사이드바 카테고리는 티스토리의 8칸(tistory_category)으로 보인다
const counts = posts.reduce((m, p) => m.set(p.tistory_category, (m.get(p.tistory_category) ?? 0) + 1), new Map());
// 티스토리가 실제로 그리는 모양(전체 글 + 카테고리 목록). 새 글이 있는 줄은 개수 뒤에 N 그림이 붙는다(실사이트: 전체 글·프로젝트)
const NEW_ICON = '<img alt="N" src="https://tistory1.daumcdn.net/tistory_admin/blogs/image/category/new_ico_5.gif" style="vertical-align:middle;padding-left:2px;"/>';
const SUBS = {}; // 2026-12-02 확정 구조는 하위 칸이 없다
const categoryList = (active) => `<ul class="tt_category"><li class=""><a href="home.html" class="link_tit"> 전체 글 <span class="c_cnt">(${posts.length})</span> ${NEW_ICON}</a>
  <ul class="category_list">${[...counts].map(([c, n]) => `<li class="${c === active ? 'selected' : ''}"><a href="category.html" class="link_item"> ${c} <span class="c_cnt">(${n})</span> ${c === '프로젝트' ? NEW_ICON : ''}</a>${
    SUBS[c] ? `\n  <ul class="sub_category_list">${SUBS[c].map(([s, k]) => `<li class=""><a href="category.html" class="link_sub_item"> ${s} <span class="c_cnt">(${k})</span> </a></li>`).join('\n')}</ul>` : ''
  }</li>`).join('\n')}</ul></li></ul>`;
const tagCounts = posts.flatMap((p) => p.tags.split(',')).reduce((m, t) => m.set(t, (m.get(t) ?? 0) + 1), new Map());
const AD = '<div style="border:2px dashed #94a3b8;border-radius:8px;padding:18px;text-align:center;color:#64748b;font-size:13px">애드센스 자리</div>';

const common = (bodyId, active) => ({
  s_t3: true, s_sidebar: true, s_sidebar_element: true, s_search: true,
  title: 'dev_leneu', blog_link: 'home.html', image: asset('web/public/icon-master-transparent.png'), // 실제로는 티스토리 프로필 사진(로컬 파일에서는 CDN 이 막혀 대신 쓴다)
  // var_tagline = 스킨 옵션 「제목 아래 한 줄 소개」의 기본값
  blogger: 'leneu', desc: '', var_tagline: '만들고 운영하며 배운 것들', count_today: '9', count_total: '45,253',
  body_id: bodyId, category_list: categoryList(active), search_name: 'search', taglog_link: '#', rss_url: '#',
  revenue_list_upper: AD, revenue_list_lower: '',
  s_rctps_popular_rep: posts.slice(3, 8).map((p) => ({
    rctps_rep_link: 'post.html', rctps_rep_title: p.title, rctps_rep_simple_date: listDate(p),
    s_rctps_rep_thumbnail: thumb(p) ? { rctps_rep_thumbnail: asset(thumb(p)) } : false,
  })),
  s_random_tags: [...tagCounts].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t]) => ({ tag_link: '#', tag_name: t })),
  s_paging: true, prev_page: 'href="#"', next_page: 'href="#"', no_more_prev: 'no-more-prev',
  s_paging_rep: [1, 2, 3, 4, 5].map((n) => ({ paging_rep_link: 'href="#"', paging_rep_link_num: n === 1 ? '<span class="selected">1</span>' : String(n) })),
});

const listItems = (list) => list.map((p) => ({
  list_rep_link: 'post.html', list_rep_title_text: p.title, list_rep_category: p.tistory_category,
  list_rep_regdate: listDate(p), list_rep_summary: p.summary,
  s_list_rep_thumbnail: thumb(p) ? { list_rep_thumbnail: asset(thumb(p)) } : false,
}));
const indexItem = (p) => ({
  s_index_article_rep: true,
  article_rep_link: 'post.html', article_rep_title: p.title, article_rep_category: p.tistory_category,
  article_rep_simple_date: date(p), article_rep_summary: p.summary,
  s_article_rep_thumbnail: thumb(p) ? { article_rep_thumbnail_url: asset(thumb(p)) } : false,
});

// 글 화면: 그림 표시 자리를 티스토리가 올린 그림처럼 figure 로 바꿔 넣는다
const POST_ID = process.env.PREVIEW_POST ?? '1';
const post = posts.find((p) => p.old_id === POST_ID);
const files = post.images.split(' ').filter(Boolean);
// 에디터는 붙여 넣은 pre 의 class 를 지우고 아무 언어나 붙인다(실제 /58 은 pre.css > code). 그 모양으로 바꿔 넣는다
const desc = bodyOf(POST_ID).replace(/<pre class="mermaid">([\s\S]*?)<\/pre>/g, '<pre class="css"><code>$1</code></pre>').replace(/<p data-tistory-image="(\d+)"[^>]*>[\s\S]*?<\/p>/g, (_, n) =>
  `<figure class="imageblock alignCenter"><span><img src="${asset(files[n - 1])}" alt=""></span></figure>`);
const others = posts.filter((p) => p.tistory_category === post.tistory_category && p !== post).slice(0, 5);

const pages = {
  // 티스토리 홈은 s_list 로 그린다(목록 제목 = '전체 글'). 목록 화면에서는 s_article_rep(s_index_article_rep)도 같은 글로 채운다
  home: { ...common('tt-body-index'), page_title: 'dev_leneu', s_list: { list_conform: '전체 글', list_count: String(posts.length) }, s_list_rep: listItems(posts.slice(0, 10)), s_article_rep: posts.slice(0, 10).map(indexItem) },
  category: {
    ...common('tt-body-category', '리서치'),
    page_title: '리서치',
    s_list: { list_conform: '리서치', list_count: String(counts.get('리서치')) },
    s_list_rep: listItems(posts.filter((p) => p.tistory_category === '리서치').slice(0, 10)),
    s_article_rep: posts.filter((p) => p.tistory_category === '리서치').slice(0, 10).map(indexItem),
  },
  // 작업물 페이지: export/pages/works.html 을 에디터가 지우는 것(주석·class)을 지운 뒤 글 본문으로 넣는다
  works: {
    ...common('tt-body-page'),
    page_title: '작업물', s_paging: false, revenue_list_upper: '',
    s_article_rep: [{
      s_permalink_article_rep: true,
      article_rep_title: '작업물', article_rep_category: '', article_rep_date: '2026. 12. 2. 22:00',
      article_rep_desc: `<div class="tt_article_useless_p_margin contents_style">${
        readFileSync(join(HERE, 'export/pages/works.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/ class="[^"]*"/g, '')
      }</div>`,
    }],
  },
  post: {
    ...common('tt-body-page', post.tistory_category),
    page_title: post.title, s_paging: false, revenue_list_upper: '',
    s_article_rep: [{
      s_permalink_article_rep: true,
      article_rep_title: post.title, article_rep_category: post.tistory_category, article_rep_category_link: 'category.html',
      article_rep_date: `${date(post)} 09:00`,
      // 티스토리가 본문 뒤에 붙이는 것: 빈 문단, 공감·공유 단추, 「카테고리의 다른 글」 표(스킨이 숨긴다)
      article_rep_desc: `<div class="tt_article_useless_p_margin contents_style">${desc}<p data-ke-size="size16">&nbsp;</p></div>`
        + '<div class="container_postbtn"><div class="postbtn_like"><button class="btn_post">♡ 공감</button> <button class="btn_post">공유</button></div></div>'
        + '<div class="another_category"><h4>카테고리의 다른 글</h4><table><tr><th>숨겨져야 한다</th></tr></table></div>',
      s_tag_label: true,
      tag_label_rep: post.tags.split(',').map((t) => `<a href="#" rel="tag">${t}</a>`).join(', '),
      s_article_prev: { article_prev_link: '#', article_prev_title: posts[1].title },
      s_article_next: { article_next_link: '#', article_next_title: posts[0].title },
      s_article_related: { s_article_related_rep: others.map((p) => ({ article_related_rep_link: '#', article_related_rep_title: p.title, article_related_rep_date: date(p) })) },
      s_rp: true, s_rp_container: true,
      s_rp_rep: [{ rp_rep_name: '방문자', rp_rep_date: '2026. 12. 2. 10:00', rp_rep_desc: '잘 읽었습니다.' }],
      s_rp_input_form: true, s_rp_member: true, s_rp_guest: true,
    }],
  },
};

const skin = readFileSync(join(HERE, 'skin/skin.html'), 'utf8')
  .replaceAll('./style.css', '../skin/style.css')
  .replaceAll('./images/', '../skin/images/')
  // 본문 위·아래 광고 자리는 치환자가 아니라 빈 div 다. 미리보기에서만 자리를 보인다
  .replace(/(<div class="ad-slot ad-slot--(?:top|bottom)">)/g, `$1${AD}`)
  // 티스토리가 댓글 앞에 넣는 블로그 이름표
  .replace('<section class="blog-cmt">', '<div data-tistory-react-app="Namecard"><div class="tt_box_namecard"><div class="tt_cont"><a class="tt_tit_cont" href="#">dev_leneu</a><br><a class="tt_desc" href="#">leneu 님의 블로그입니다.</a><br><button class="tt_btn_subscribe" type="button">구독하기 +</button></div></div></div><section class="blog-cmt">');
for (const [name, scope] of Object.entries(pages)) writeFileSync(join(OUT, `${name}.html`), render(skin, scope));
console.log(`→ ${relative(ROOT, OUT)}/{home,post,category,works}.html (글: ${post.old_id} ${post.title})`);

if (process.argv.includes('--shot')) {
  const { chromium } = await import(pathToFileURL(join(ROOT, 'web/node_modules/playwright/index.mjs')).href);
  const browser = await chromium.launch();
  const shots = [
    ['home', 'desktop', { width: 1280, height: 900 }, 'light'],
    ['post', 'desktop', { width: 1280, height: 900 }, 'light'],
    ['post', 'desktop-dark', { width: 1280, height: 900 }, 'dark'],
    ['category', 'desktop', { width: 1280, height: 900 }, 'light'],
    ['home', 'mobile', { width: 390, height: 844 }, 'light'],
    ['post', 'mobile', { width: 390, height: 844 }, 'light'],
    ['works', 'desktop', { width: 1280, height: 900 }, 'light'],
    ['works', 'desktop-dark', { width: 1280, height: 900 }, 'dark'],
    ['works', 'mobile', { width: 390, height: 844 }, 'light'],
  ];
  for (const [page, label, viewport, theme] of shots) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme);
    const tab = await ctx.newPage();
    await tab.goto(pathToFileURL(join(OUT, `${page}.html`)).href, { waitUntil: 'networkidle' });
    await tab.waitForTimeout(1500); // mermaid 를 CDN 에서 받아 그릴 시간
    await tab.screenshot({ path: join(OUT, `${page}-${label}.png`) });
    if (page === 'home' && label === 'desktop') {
      await tab.locator('.blog-rail-brand').screenshot({ path: join(OUT, 'sidebar-head.png') });
      await tab.locator('.blog-rail-foot').screenshot({ path: join(OUT, 'sidebar-foot.png') });
      await tab.locator('.blog-cattree').screenshot({ path: join(OUT, 'sidebar-category.png') });
      await tab.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
      await tab.locator('.blog-cattree').screenshot({ path: join(OUT, 'sidebar-category-dark.png') });
    }
    await ctx.close();
  }
  await browser.close();
  console.log(`→ 스크린샷 ${shots.length}장`);
}
