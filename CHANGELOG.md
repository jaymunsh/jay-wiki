# Changelog

Korean: [CHANGELOG.ko.md](CHANGELOG.ko.md)

## Operations — 2026-12-17

No app image changes, so web and omok versions stay at 0.2.0 and 1.1.0.

### Security
- web (dev only): vite 8.3.5 → 8.4.4 for GHSA-p4f5-76q4-ffq7 (critical), pulled in by vitest. Runtime images are unaffected.

### Changed
- Rollback smoke (`rollback-deployment.sh`) and the public security boundary check now hit leneu.store, including `ssh.leneu.store` for the Access gateway.
- Alertmanager Telegram links open grafana.leneu.store.

## web 0.2.0 · omok 1.1.0 — 2026-12-17

leneu.cloud expires on 2027-01-02. Until then the site answers on both domains; leneu.store is canonical.

### Added
- Ingress hosts `portfolio`, `blog`, `game`, `admin`, `grafana`.leneu.store next to the leneu.cloud ones, including `/ws/chat` and `/omok`.
- Web host checks accept the leneu.store hosts. The admin login on `admin.leneu.store` asks for the OTP like the old host.
- Chat WebSocket origins allow `https://portfolio.leneu.store`.
- Omok accepts sockets from `EXTRA_ORIGINS` besides `PUBLIC_ORIGIN`; production lists `https://game.leneu.cloud` there.
- Visit stats count leneu.store referrers as internal.

### Security
- web: dompurify 3.4.17 → 3.5.1 (GHSA-qm7q-q8h9-jg8q, GHSA-hrxw-jjj6-2g2j), pulled in by mermaid.

### Changed
- Canonical URLs, sitemaps, robots and og:url use leneu.store (`portfolio`, `blog`, `game`), and Grafana links point to grafana.leneu.store.
- Visitors on a leneu.cloud host are sent to `admin.leneu.cloud`; everyone else goes to `admin.leneu.store`.
