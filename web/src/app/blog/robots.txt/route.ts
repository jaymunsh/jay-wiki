/**
 * 블로그 host 의 robots.txt. middleware 가 /robots.txt → /blog/robots.txt 로 rewrite 한다.
 *
 * Next 의 robots.ts 규약을 쓰지 않는 이유: 그 규약은 app 루트에서만 동작해서
 * app/blog/robots.ts 는 robots.txt 를 만들지 않고, 요청이 동적 [id] 라우트로 흘러 404 가 된다.
 * 정적 세그먼트인 라우트 핸들러는 [id] 보다 먼저 매칭되므로 그 문제가 없다.
 */
export function GET() {
  // 블로그 전체가 noindex 다(middleware 의 X-Robots-Tag, layout 의 meta). Disallow 를 걸면
  // 크롤러가 페이지를 못 읽어 noindex 도 못 본다. 그래서 막지 않고, sitemap 도 내지 않는다.
  const body = ['User-Agent: *', 'Allow: /', ''].join('\n');

  return new Response(body, {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
}
