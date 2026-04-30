---
name: market-briefing
description: Use this skill whenever the user requests a Korean and/or US stock market briefing, daily market wrap, KOSPI/KOSDAQ/Dow/Nasdaq snapshot, leading-stocks/themes report, or asks to package such research as a docx file. The skill orchestrates two subagents (hankyung-chrome-researcher and naver-mcp-researcher) running IN PARALLEL — one scrapes Hankyung via Claude for Chrome, the other queries Naver news via MCP — then synthesizes both feeds into a Korean-language briefing and (optionally) a polished docx report.
---

# Market Briefing Skill

증시 시황 리서치를 두 개의 서브에이전트로 **병렬 실행**한 뒤 통합·리포트화합니다.

## 트리거

- "한국 증시 / 코스피 / 코스닥 시황 알려줘"
- "미국 증시 / 다우 / 나스닥 / 빅테크 마감"
- "주도 종목 / 주도 테마 정리"
- "오늘 시황 리포트 docx로"
- "한국경제 + 네이버 증권 정보 합쳐줘"

## 워크플로

### 1단계 — 명세 확인 (필요 시)

`AskUserQuestion`으로 다음을 한 번에 묻습니다(이미 답이 있다면 생략):
- 출력 형식: 채팅 요약 / Word 문서(.docx) / PDF / 라이브 아티팩트
- 조사 범위: 지수 시황 / 주도 종목·테마 / 환율·유가·금리 / 매크로 뉴스

### 2단계 — 병렬 리서치 (★ 핵심)

**같은 메시지에서 Agent 도구를 두 번 호출**해 두 서브에이전트를 동시 실행합니다. 직렬로 호출하면 시간이 두 배로 늘어나니 반드시 단일 메시지·다중 tool_use 블록으로 처리하세요.

```
Agent(subagent_type="hankyung-chrome-researcher",
      description="한국경제 사이트 시황 리서치",
      prompt="<오늘 날짜와 사용자 관심 범위 전달>")

Agent(subagent_type="naver-mcp-researcher",
      description="네이버 뉴스 시황 검증·보강",
      prompt="<같은 관심 범위 + 다출처 보강 지시>")
```

각 에이전트에게 전달할 프롬프트는 자급자족적이어야 합니다(이전 대화 컨텍스트 없음).

### 3단계 — 통합

두 결과를 받은 뒤:
- **수치 일치 검증**: 코스피·코스닥 종가/등락률이 두 출처에서 동일한지 확인. 불일치 시 사용자에게 알림.
- **중복 제거**: 동일 헤드라인은 한 번만 인용.
- **부가 정보 분리**: 한국경제는 심층 분석, 네이버는 다출처 검증/추가 테마 — 각각의 강점을 살려 섹션 배치.

### 4단계 — 결과물 생성

#### 채팅 요약 (기본)
- 한 줄 요약 → 한국 증시 → 미국 증시 → 통합 인사이트 → 출처 목록
- 이모지·과도한 굵게 처리 자제, 표는 가독성에 도움이 될 때만 사용.

#### docx 리포트 (사용자가 요청 시)
1. `scripts/generate_report.js`를 사용자 작업 폴더에 복사.
2. 통합한 데이터를 Node 스크립트의 변수에 주입(혹은 JSON 파일로 전달).
3. `node generate_report.js <출력경로>` 실행.
4. `validate.py`로 검증. 실패 시 unpack→fix→repack.
5. computer:// 링크로 사용자에게 전달.

## 출력 규칙

- **언어**: 한국어 기본(사용자 언어 유지).
- **인용**: 매체 원문 인용은 20단어 미만, 출처 URL 필수.
- **표**: 큰 색면(검정 셀) 금지 — `ShadingType.CLEAR`로 헤더 톤만 강조.
- **글꼴**: docx에서 한글은 `Malgun Gothic` 또는 `맑은 고딕`.
- **사상자/지정학 이슈**: 시장 영향 중심으로만 다루고 자극적 표현 자제.

## 실패 모드 처리

- **Claude for Chrome 차단/오류**: 한국경제만 실패한 경우, 네이버 단독 결과로 완성하되 보고서에 명시.
- **Naver MCP 미설치**: 한국경제 단독 진행 + 사용자에게 Naver 커넥터 설치 권장.
- **두 채널 모두 실패**: WebSearch로 폴백하고 한계를 사용자에게 알림.

## 변경 이력

- v1.0.0 — 초기 버전. Hankyung(Claude for Chrome) + Naver MCP 병렬 + docx 리포트.
