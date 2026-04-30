# market-research plugin

한국·미국 증시 시황을 **두 채널 병렬 리서치**로 수집해 통합 브리핑/리포트(docx)를 생성하는 Cowork 플러그인입니다.

## 설치 방법

이 폴더는 **마켓플레이스 + 플러그인**을 겸합니다. Claude Code/Cowork 슬래시 커맨드로 설치하세요.

```
/plugin marketplace add C:\Users\emibq\Desktop\에이전트\코워크\market-research-plugin
/plugin install market-research@market-research
```

설치 후 재시작하면 `/market-brief` 커맨드와 `market-briefing` 스킬이 활성화됩니다. 제거는 다음과 같이 합니다.

```
/plugin uninstall market-research@market-research
/plugin marketplace remove market-research
```

## 구성

```
market-research-plugin/
├── .claude-plugin/
│   └── plugin.json              # 플러그인 매니페스트
├── agents/
│   ├── hankyung-chrome-researcher.md   # Claude for Chrome 전담
│   └── naver-mcp-researcher.md         # Naver Search MCP 전담
├── skills/
│   └── market-briefing/
│       ├── SKILL.md             # 오케스트레이션 스킬
│       ├── scripts/
│       │   └── generate_report.js  # docx 생성기
│       └── examples/
│           └── sample_data.json    # 데이터 스키마 예시
├── commands/
│   └── market-brief.md          # /market-brief 슬래시 커맨드
└── README.md
```

## 핵심 아키텍처

```
사용자 요청
    │
    ▼
[market-briefing 스킬]
    │
    ├─── (병렬) ──► hankyung-chrome-researcher  (한국경제 사이트)
    │
    └─── (병렬) ──► naver-mcp-researcher        (네이버 뉴스 검색)
                          │
                          ▼
                  결과 통합·검증
                          │
                          ▼
              채팅 요약  또는  docx 리포트
```

두 서브에이전트는 **단일 메시지에서 동시 호출**되어 라운드트립을 절반으로 줄입니다.

## 사용 방법

### 슬래시 커맨드

```
/market-brief
/market-brief docx
/market-brief both
```

### 자연어 트리거

- "한국 증시 시황 정리해줘"
- "오늘 코스피·코스닥·미국 빅테크 마감 알려줘"
- "주도 종목·테마만 뽑아서 docx로"

## 의존성

- **Claude for Chrome 확장** (브라우저 연결 필수) — `hankyung-chrome-researcher`용
- **Naver Search MCP** (`mcp__...NaverSearch-search_news` 도구) — `naver-mcp-researcher`용
- **Node.js + `docx` npm 패키지** — `generate_report.js` 실행
- (선택) **`anthropic-skills:docx`** — 검증·수정·repack 워크플로

## 데이터 스키마

`generate_report.js`에 전달하는 JSON은 `examples/sample_data.json` 참고. 주요 키:
- `title`, `subtitle`, `asOfDate`, `summary`
- `korea`: `indices[]`, `themes[]`, `weakSectors[]`
- `us`: `indices[]`, `bigtech[]`, `themes[]`
- `macro[]`, `sources[]`

색상은 `change` 문자열(▲/▼ 또는 +/-)을 보고 자동으로 녹색/빨강 처리됩니다.

## 확장 포인트

- 검색 쿼리 추가: `naver-mcp-researcher`의 권장 쿼리 목록 수정
- 다른 매체 연동: `agents/`에 매체별 에이전트 추가 후 스킬에서 병렬 호출 확장
- 차트 삽입: `generate_report.js`에 `ImageRun` 블록 추가 (PNG 사전 생성 후 임베드)
