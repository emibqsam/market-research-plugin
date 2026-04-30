---
description: 한국·미국 증시 시황을 한국경제(Claude for Chrome)와 네이버 뉴스(Naver MCP) 두 채널에서 병렬 수집하고 통합 브리핑을 생성합니다.
---

# /market-brief

`market-briefing` 스킬을 즉시 트리거하는 슬래시 커맨드입니다.

## 동작

1. 사용자에게 출력 형식·관심 범위를 짧게 묻고
2. **두 서브에이전트를 병렬로 실행** — `hankyung-chrome-researcher`와 `naver-mcp-researcher`
3. 결과를 통합해 채팅 요약 또는 docx 리포트로 결과물 생성

## 옵션 인자

`/market-brief docx` 처럼 인자를 붙이면 스킬이 곧바로 docx 리포트로 결과물을 만들도록 유도합니다.

옵션:
- `summary` (기본) — 채팅 요약
- `docx` — Word 문서 생성
- `both` — 채팅 요약 + docx 동시 생성
