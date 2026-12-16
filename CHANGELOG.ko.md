# 변경 기록

English: [CHANGELOG.md](CHANGELOG.md)

## web 0.2.0 · omok 1.1.0 — 2026-12-17

leneu.cloud는 2027-01-02에 만료됩니다. 그때까지는 두 도메인으로 모두 열고, 정본 주소는 leneu.store입니다.

### 추가
- 인그레스에 `portfolio`, `blog`, `game`, `admin`, `grafana`.leneu.store를 leneu.cloud와 함께 등록했습니다. `/ws/chat`과 `/omok`도 포함합니다.
- 웹의 host 판정이 leneu.store를 받습니다. `admin.leneu.store` 로그인도 옛 주소처럼 처음부터 OTP를 묻습니다.
- 채팅 WebSocket이 `https://portfolio.leneu.store` origin을 허용합니다.
- 오목은 `PUBLIC_ORIGIN` 외에 `EXTRA_ORIGINS`에 적은 origin의 소켓도 받습니다. 운영에는 `https://game.leneu.cloud`를 적었습니다.
- 방문 통계가 leneu.store에서 온 이동을 내부 이동으로 셉니다.

### 보안
- web: mermaid가 쓰는 dompurify를 3.4.17에서 3.5.1로 올렸습니다(GHSA-qm7q-q8h9-jg8q, GHSA-hrxw-jjj6-2g2j).

### 변경
- canonical·sitemap·robots·og:url이 leneu.store(`portfolio`, `blog`, `game`)를 씁니다. Grafana 링크는 grafana.leneu.store로 갑니다.
- leneu.cloud host로 들어온 사람은 `admin.leneu.cloud`로, 그 밖에는 `admin.leneu.store`로 보냅니다.
