# 트릭컬 갤러리 공략 모음

[공략 목차](https://stare3250-afk.github.io/rollthechess_Guide/#home) · [전체 공략](https://stare3250-afk.github.io/rollthechess_Guide/#all)

## 글 하나를 여러 곳에서 찾게 하기

`catalog.js`의 `guides`에 원문 하나당 한 줄을 둔다. 제목이나 주소가 바뀌어도 같은 글의 `id`는 유지한다. 책갈피가 이 값으로 연결된다. `topics`는 여러 개를 선택할 수 있고, `section`은 뉴비 가이드에 함께 실을 때만 지정한다. 각 구역에서는 파일에 적힌 순서대로 보인다.

- `topics`에 주제명, `sections`에 입문 순서, `indexGroups`에 대문, `official`에 공식 채널을 둔다.
- 목차 행의 세 번째 값은 공략 ID 또는 내부 경로다. 원문 주소는 해당 글에만 둔다.
- 01~14는 기존 순번이다. 새 글에는 `no`를 넣지 않는다. 뉴비 가이드의 성장·전투·기타에 더할 때는 각각 `growth`, `battle`, `etc`를 쓴다.
- `tags`에는 사람들이 쓰는 약칭과 다른 표기를 넣는다. 선택값 `basis`는 원문이 다루는 버전이나 시점, `checked`는 실제 본문을 확인한 날(YYYY-MM-DD)이다. 확인하지 않은 값은 비워 두는 대신 필드를 생략한다.
- 주소만 열리는지와 게임 내용이 아직 맞는지는 따로 확인한다. 공략 기준이 바뀌었다면 요약에도 남긴다.

## 추가와 검수

실행 시 별도 빌드가 필요 없다. 도구는 저장소 루트에서 Node.js로 실행한다. 입력 파일은 아래 형태의 UTF-8 JSON 한 건이며 저장소 밖에 둔다.

```json
{"id":"sample-post","title":"공략 제목","topics":["hero","growth"],"summary":"이 글을 보면 해결할 수 있는 문제","tags":"별칭 검색어","url":"https://example.org/guide"}
```

| 명령 | 하는 일 |
| --- | --- |
| `node tools/catalog.cjs add ../entry.json` | 검사를 통과한 글 한 건을 끝에 추가 |
| `node tools/catalog.cjs check HEAD` | 커밋 전 직전 목록과 ID·번호·주소·기존 분류 대조 |
| `node tools/catalog.cjs list` | 주제별 건수와 전체 목록 출력 |
| `node tools/catalog.cjs review` | 확인일 없는 글 중 기준 시점이 있거나 전투·재화·유틸인 항목부터 출력 |
| `node tools/catalog.test.cjs` | 테스트용 데이터로 중복 주소·누락·잘못된 순번과 분류 차단 확인 |

`check`만 실행하면 현재 자료를 검사한다. 기준 커밋 대조는 이 관리 형식을 도입한 이후의 커밋끼리 사용한다. 원문 교체가 필요할 때는 변경 전후 주소를 직접 검토하고 같은 글의 ID를 보존한다. 도구는 게시글 접속이나 최신 패치 적합성까지 판정하지 않는다.

배포 전에는 목차·전체·책갈피·공식 사이트와 모바일 줄바꿈을 확인한다. 갤러리 게시용 HTML과 이미지는 별도로 관리한다.
