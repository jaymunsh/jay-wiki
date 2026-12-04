/* jay-blog 티스토리 스킨: React 화면이 하던 일을 작은 스크립트로 옮겼다.
   테마 토글, 모바일 드로어, 스크롤 바, 요약·목차, mermaid, 링크 복사. */
(function () {
  var root = document.documentElement;
  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };

  /* ---- 테마 ---- */
  var SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  var MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  function paintToggles() {
    var dark = root.getAttribute('data-theme') === 'dark';
    $$('[data-theme-toggle]').forEach(function (b) {
      b.innerHTML = dark ? SUN : MOON;
      b.setAttribute('aria-label', dark ? '라이트 모드로 전환' : '다크 모드로 전환');
    });
  }
  $$('[data-theme-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
      paintToggles();
      renderMermaid(true);
    });
  });
  paintToggles();


  /* ---- 모바일 드로어 ---- */
  var shell = $('#blog-shell');
  var burger = $('[data-burger]');
  var rail = $('.blog-rail');
  // 열면 서랍으로 포커스를 옮긴다. 검색 칸이 아니라 서랍 자체로 — 모바일에서 키보드가 튀어나오지 않는다.
  // 닫으면 버튼으로 돌려준다. 서랍 안 링크를 눌러 닫을 때는 페이지가 바뀌므로 돌려주지 않는다.
  rail.setAttribute('tabindex', '-1');
  function setOpen(open, back) {
    shell.classList.toggle('open', open);
    root.classList.toggle('drawer-open', open); // 열린 동안 뒤 본문 스크롤을 막는다(style.css)
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    $('[data-scrim]').tabIndex = open ? 0 : -1;
    if (open) rail.focus({ preventScroll: true });
    else if (back) burger.focus();
  }
  var isOpen = function () { return shell.classList.contains('open'); };
  burger.addEventListener('click', function () { setOpen(!isOpen(), true); });
  $('[data-scrim]').addEventListener('click', function () { setOpen(false, true); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) setOpen(false, true); });
  rail.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
  // 서랍이 열린 채 화면이 넓어지면(가로 회전) 데스크톱 레일로 돌아가므로 상태를 푼다
  window.matchMedia('(max-width: 820px)').addEventListener('change', function (m) { if (!m.matches && isOpen()) setOpen(false); });

  /* ---- 스크롤하면 나타나는 상단 바 ---- */
  var bar = $('[data-stickybar]');
  function onScroll() { bar.classList.toggle('on', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  $('[data-top]').addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

  /* ---- 글 화면 ---- */
  var body = $('.blog-art-body');
  var title = $('[data-art-title]');

  /* ---- 접기 ----
     티스토리 에디터는 붙여 넣은 details·summary 를 지운다. convert.mjs 가 <div data-fold="요약"> 으로 옮겨 두었으니
     여기서 details 로 되돌린다. mermaid·표·문법 색보다 먼저 해야 그쪽이 접힌 상태를 안다. */
  if (body) $$('div[data-fold]', body).forEach(function (div) {
    var d = document.createElement('details');
    if (div.getAttribute('data-fold-open')) d.open = true;
    var s = document.createElement('summary');
    s.textContent = div.getAttribute('data-fold');
    d.appendChild(s);
    while (div.firstChild) d.appendChild(div.firstChild);
    div.parentNode.replaceChild(d, div);
  });
  if (title) {
    $('[data-sb-title]').textContent = title.textContent.trim();
    var cat = $('[data-art-cat]');
    if (cat) $('[data-sb-cat]').textContent = cat.textContent.trim();
  }

  if (body && title) {
    // 옛 에디터 글의 빈 문단(<p>&nbsp;</p>, <h1>&nbsp;</h1>)은 줄 간격 대신 쓰던 것이다. 스킨이 문단 여백을 주므로 숨긴다.
    $$('p, h1', body).forEach(function (el) {
      if (!el.textContent.trim() && !el.querySelector('img, iframe, figure, video')) el.classList.add('is-empty');
    });

    // 변환 스크립트가 본문 맨 앞에 둔 요약 문단을 제목 아래로 옮긴다.
    var lede = $('p.post-summary', body);
    if (lede) {
      lede.className = 'sum';
      title.parentNode.insertBefore(lede, title.nextSibling);
    }

    // 목차: ## 과 ### 을 모은다. 항목이 둘 이하면 그리지 않는다(jay-blog 와 같은 규칙).
    var heads = $$('h2, h3', body);
    var seen = {};
    heads.forEach(function (h) {
      if (h.id) return;
      var base = h.textContent.trim().toLowerCase().replace(/[^0-9a-z가-힣ㄱ-ㅎㅏ-ㅣ]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
      seen[base] = (seen[base] || 0) + 1;
      h.id = seen[base] === 1 ? base : base + '-' + seen[base];
    });
    if (heads.length >= 3) {
      var nav = document.createElement('nav');
      nav.className = 'blog-toc';
      nav.setAttribute('aria-label', '목차');
      nav.innerHTML = '<p class="blog-toc__head">목차<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg></p><ul></ul>';
      var ul = $('ul', nav);
      heads.forEach(function (h) {
        var li = document.createElement('li');
        li.setAttribute('data-depth', h.tagName === 'H3' ? '3' : '2');
        var a = document.createElement('a');
        a.href = '#' + encodeURIComponent(h.id);
        a.innerHTML = '<span></span><i aria-hidden="true">→</i>';
        a.firstChild.textContent = h.textContent.trim();
        li.appendChild(a);
        ul.appendChild(li);
      });
      body.parentNode.insertBefore(nav, $('.ad-slot--top') || body);
    }

    // 링크 복사. 공유 미리보기(og:title·og:image)는 티스토리가 head 에 넣는다.
    var share = $('[data-share]');
    if (share) share.addEventListener('click', function () {
      var done = function () { share.textContent = '복사됨'; };
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done);
      else window.prompt('주소를 복사하세요', location.href);
    });
  }

  /* ---- 작업물 페이지: 첫 줄이 「그림·이름·분류·설명·작업물·소개 글」인 표를 카드 그리드로 바꾼다 ----
     티스토리 에디터는 div·class·외부 그림을 지우고 표와 링크만 남긴다. 그래서 데이터는 표로 두고 모양은 스킨이 그린다.
     그림 칸에는 스킨 images/ 의 파일 이름(work-*.png)을 적거나, 에디터로 그림을 올린다. */
  var WORK_HEAD = '그림|이름|분류|설명|작업물|소개 글';
  var skinImages = (function () {
    var me = document.querySelector('script[src*="/skin/images/script.js"]');
    return me ? me.src.replace(/script\.js.*$/, '') : './images/';
  })();
  $$('table', body || document).forEach(function (table) {
    var rows = $$('tr', table);
    var cells = function (tr) { return $$('td, th', tr); };
    if (!rows.length || cells(rows[0]).map(function (c) { return c.textContent.trim(); }).join('|') !== WORK_HEAD) return;
    var grid = document.createElement('div');
    grid.className = 'work-grid';
    rows.slice(1).forEach(function (tr) {
      var c = cells(tr);
      if (c.length < 6) return;
      var img = $('img', c[0]);
      var file = c[0].textContent.trim();
      var src = img ? img.getAttribute('src') : file ? skinImages + file : '';
      var card = document.createElement('div');
      card.className = 'work-card';
      card.innerHTML = '<span class="work-visual"></span><span class="work-body"><span class="work-kind"></span>'
        + '<span class="work-title"></span><span class="work-desc"></span><span class="work-links"></span></span>';
      if (src) {
        var im = document.createElement('img');
        im.src = src; im.alt = ''; im.loading = 'lazy';
        $('.work-visual', card).appendChild(im);
      }
      $('.work-title', card).textContent = c[1].textContent.trim();
      $('.work-kind', card).textContent = c[2].textContent.trim();
      $('.work-desc', card).textContent = c[3].textContent.trim();
      var links = $('.work-links', card);
      var post = $('a', c[5]);
      var app = $('a', c[4]);
      if (post) { post.className = 'work-post'; post.textContent = '글 보기'; links.appendChild(post); }
      if (app) {
        app.className = 'work-app';
        app.textContent = (app.textContent.trim() || '작업물') + ' →';
        if (app.host !== location.host) { app.target = '_blank'; app.rel = 'noopener'; }
        links.appendChild(app);
      }
      grid.appendChild(card);
    });
    // 표를 감싼 div.table-scroll 이 있으면 그것째 바꾼다
    var holder = table.parentNode.classList.contains('table-scroll') ? table.parentNode : table;
    holder.parentNode.replaceChild(grid, holder);
    // 바로 앞 제목 「유틸리티 (11)」은 카드 묶음 머리로 다듬는다
    var head = grid.previousElementSibling;
    if (head && /^H[23]$/.test(head.tagName)) {
      var m = head.textContent.trim().match(/^(.*?)\s*\((\d+)\)$/);
      head.className = 'work-sec-head';
      if (m) head.innerHTML = '';
      if (m) { head.appendChild(document.createTextNode(m[1] + ' ')); var n = document.createElement('span'); n.textContent = '(' + m[2] + ')'; head.appendChild(n); }
    }
  });

  /* ---- mermaid: 도표가 있는 글에서만 불러온다 ---- */
  // 티스토리 에디터는 붙여 넣은 코드 블록의 class 를 지우고 아무 언어(css·groovy…)나 붙인다.
  // 그래서 class 대신 첫 줄이 mermaid 문법 키워드인 pre > code 도 도표로 본다.
  // 첫 줄 전체가 키워드여야 한다(graph·flowchart 는 방향까지). 「graph = ...」 같은 보통 코드는 걸리지 않는다.
  var MERMAID_HEAD = /^\s*((graph|flowchart)\s+(TB|TD|BT|RL|LR)|sequenceDiagram|classDiagram(-v2)?|stateDiagram(-v2)?|erDiagram|journey|gantt|pie(\s+(showData|title\s.*))?|quadrantChart|requirementDiagram|gitGraph|mindmap|timeline|sankey-beta|xychart-beta|block-beta|packet-beta|architecture-beta|C4Context)\s*;?\s*(\n|$)/;
  var diagrams = $$('pre.mermaid, div.mermaid, pre > code').filter(function (el) {
    if (el.tagName !== 'CODE') return true;
    if (el.parentNode.classList.contains('mermaid')) return false; // pre.mermaid 가 이미 잡았다
    return /\blanguage-mermaid\b/.test(el.className) || MERMAID_HEAD.test(el.textContent);
  });
  var sources = diagrams.map(function (el) { return el.textContent; });
  // 접힌 details 안의 도표는 크기를 잴 수 없어 그리면 깨진다. 펼칠 때 그린다.
  var shown = function (el) { return !el.closest('details:not([open])'); };
  function drawMermaid(nodes) {
    nodes = nodes.filter(function (el) { return !el.getAttribute('data-processed'); });
    if (nodes.length) window.mermaid.run({ nodes: nodes }).catch(function () {});
  }
  function renderMermaid(again) {
    if (!diagrams.length || !window.mermaid) return;
    if (again) diagrams.forEach(function (el, i) { el.removeAttribute('data-processed'); el.textContent = sources[i]; });
    window.mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: root.getAttribute('data-theme') === 'dark' ? 'dark' : 'default',
      fontFamily: 'Pretendard Variable, sans-serif',
    });
    drawMermaid(diagrams.filter(shown));
  }
  if (body) body.addEventListener('toggle', function (e) {
    if (e.target.open && window.mermaid) drawMermaid(diagrams.filter(function (el) { return e.target.contains(el) && shown(el); }));
  }, true);
  if (diagrams.length) {
    diagrams = diagrams.map(function (el) {
      if (el.tagName !== 'CODE') return el;
      var pre = el.parentNode;
      pre.className = 'mermaid';
      pre.textContent = el.textContent;
      return pre;
    });
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.min.js';
    s.onload = function () { renderMermaid(false); };
    document.head.appendChild(s);
  }

  /* ---- 본문 표 ----
     티스토리 에디터는 th 가 든 머리줄을 표 앞의 맨 글자(「구분 MVP 범위」)로 빼낸다. 칸 경계는 사라진다.
     - convert.mjs 가 남긴 tr[data-head] 가 있으면 그 줄이 머리줄이다(새로 옮기는 글).
     - 표 앞에 빠진 머리줄 글자가 있고 낱말 수가 칸 수와 같으면 머리줄을 되살린다. 다르면 표 제목(.table-cap)으로 둔다.
     - 빠진 글자가 없는 표(에디터에서 바로 만든 표)는 첫 줄을 머리줄로 본다.
     가로로 넘치면 .table-scroll 만 옆으로 밀린다. 작업물 표는 위에서 카드로 바뀌었다. */
  if (body) $$('table', body).forEach(function (table) {
    if (table.closest('.another_category')) return;
    var host = table.parentNode;
    var lost = '';
    if (host.tagName === 'DIV' && host !== body && !host.classList.contains('table-scroll')) {
      Array.prototype.slice.call(host.childNodes).forEach(function (n) {
        if (n.nodeType === 3 && n.nodeValue.trim()) { lost += ' ' + n.nodeValue.trim(); n.nodeValue = ''; }
      });
      lost = lost.trim();
    }
    var first = table.rows[0];
    var cols = first ? first.cells.length : 0;
    var head = !!table.querySelector('tr[data-head]');
    if (!head && lost) {
      var words = lost.split(/\s+/);
      if (words.length === cols) {
        var tr = document.createElement('tr');
        tr.setAttribute('data-head', '1');
        words.forEach(function (w) { var td = document.createElement('td'); td.textContent = w; tr.appendChild(td); });
        first.parentNode.insertBefore(tr, first);
        head = true;
      } else {
        var cap = document.createElement('p');
        cap.className = 'table-cap';
        cap.textContent = lost;
        host.insertBefore(cap, table);
      }
    } else if (!head && first) {
      first.setAttribute('data-head', '1');
      head = true;
    }
    var wrap = document.createElement('div');
    wrap.className = 'table-scroll';
    table.parentNode.insertBefore(wrap, table);
    wrap.appendChild(table);
  });

  /* ---- 코드 글꼴: 코드(블록·인라인)가 있는 글에서만 D2Coding 을 불러온다 ----
     npm d2coding@1.3.2 의 한글 서브셋(woff2 약 350KB, font-display: swap). 글꼴 이름은 'D2Coding' */
  if (body && $('pre:not(.mermaid), code', body)) {
    var mono = document.createElement('link');
    mono.rel = 'stylesheet';
    mono.href = 'https://cdn.jsdelivr.net/npm/d2coding@1.3.2/d2coding-subset.css';
    document.head.appendChild(mono);
  }

  /* ---- 코드 블록 문법 색 (highlight.js) ----
     티스토리가 pre 에 붙이는 class(routeros·ruby…)는 에디터의 추정이라 믿지 않는다.
     convert.mjs 가 남긴 pre[data-lang] 이 있으면 그 언어로, 없으면 흔한 언어 안에서 자동 감지한다.
     자동 감지가 자신 없으면(relevance < 8, 대개 한글 예시 글) 칠하지 않는다. mermaid 는 건너뛴다. */
  var codeBlocks = body ? $$('pre > code', body).filter(function (c) { return !c.parentNode.classList.contains('mermaid'); }) : [];
  if (codeBlocks.length) {
    var ALIAS = { tsx: 'typescript', jsx: 'javascript', zsh: 'bash', sh: 'bash', console: 'bash', html: 'xml', yml: 'yaml' };
    var AUTO = ['bash', 'javascript', 'typescript', 'python', 'java', 'json', 'yaml', 'sql', 'xml', 'css', 'markdown', 'go', 'kotlin', 'dockerfile'];
    var paint = function () {
      codeBlocks.forEach(function (code) {
        var lang = (code.parentNode.getAttribute('data-lang') || '').toLowerCase();
        lang = ALIAS[lang] || lang;
        if (lang === 'text' || lang === 'plaintext' || lang === 'mermaid') return;
        var src = code.textContent, res = null;
        try {
          if (lang && window.hljs.getLanguage(lang)) res = window.hljs.highlight(src, { language: lang, ignoreIllegals: true });
          else if (!lang) { res = window.hljs.highlightAuto(src, AUTO.filter(function (l) { return window.hljs.getLanguage(l); })); if (res.relevance < 8) res = null; }
        } catch (e) { res = null; }
        if (!res) return;
        code.innerHTML = res.value;
        code.classList.add('hljs');
      });
    };
    var hs = document.createElement('script');
    hs.src = 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js';
    hs.onload = paint;
    document.head.appendChild(hs);
  }

  /* ---- 목록 날짜를 2026.12.03 한 형식으로 ----
     티스토리는 오늘 글을 시각(13:45:43)으로, 다른 목록은 「2026. 10. 10.」처럼 준다. 오늘은 한국 시간 기준 */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var kst = new Date(Date.now() + 9 * 3600e3);
  var TODAY = kst.getUTCFullYear() + '.' + pad(kst.getUTCMonth() + 1) + '.' + pad(kst.getUTCDate());
  function normDate(t) {
    t = t.trim();
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(t)) return TODAY;
    var m = t.match(/^(\d{4})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})\.?(\s+\d{1,2}:\d{2}(:\d{2})?)?$/);
    return m ? m[1] + '.' + pad(+m[2]) + '.' + pad(+m[3]) : t;
  }
  $$('.blog-samecat .d, .blog-rail time, .blog-post-date time').forEach(function (el) {
    var v = normDate(el.textContent);
    if (v !== el.textContent) el.textContent = v;
  });
})();
