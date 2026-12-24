// 글마다 고정 id를 하나만 사용한다. topics에는 여러 분류를 지정할 수 있다.
const guides = [
  {"id":"macro","title":"리세 매크로","topics":["start","tools"],"summary":"설치와 사용법","tags":"리세마라 자동 매크로","url":"https://gall.dcinside.com/mgallery/board/view?id=rollthechess&no=2569557"},
  {"id":"manual","title":"손리세 방법","topics":["start"],"summary":"직접 리세마라 하는 법","tags":"리세 손리세 수동","url":"https://gall.dcinside.com/rollthechess/2631593"},
  {"id":"pick","title":"리세·스킬·사도 추천 가이드","topics":["start","hero","tools"],"summary":"리세 추천과 사도별 스킬","tags":"스킬표 추천표 리세마라 사도추천","url":"https://mediate1082.github.io/Trickal-Revive-Skill-Guide-Beta-0.8/"},
  {"id":"level","title":"뉴비 성장 길라잡이","topics":["start","growth"],"summary":"처음 시작할 때의 성장 순서","tags":"초보 육성 입문","url":"https://gall.dcinside.com/rollthechess/2859655"},
  {"id":"board","title":"보드 색칠 가이드","topics":["growth"],"summary":"보드 색칠과 성장","tags":"황크 색칠공부","url":"https://gall.dcinside.com/rollthechess/2628374"},
  {"id":"rank","title":"랭크작","topics":["growth","hero"],"summary":"사도 랭크 올리기","tags":"랭크 장비","url":"https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=318164"},
  {"id":"currency","title":"트릭컬 재화 공략","topics":["money"],"summary":"재화 종류와 사용처","tags":"돈 골드","url":"https://m.dcinside.com/board/rollthechess/2677441"},
  {"id":"lunch","title":"도시락 싸기 공략","topics":["growth"],"summary":"도시락 준비 방법","tags":"장비","url":"https://gall.dcinside.com/rollthechess/2695387"},
  {"id":"tasks","title":"일일 숙제","topics":["daily"],"summary":"매일 챙길 일 정리","tags":"일퀘 루틴 숙제","url":"https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=2636403"},
  {"id":"daily-shop","title":"일일 상점","topics":["daily","money"],"summary":"매일 확인하는 상점","tags":"구매 일상 루틴","url":"https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=2630189"},
  {"id":"tips","title":"뉴비 주의사항","topics":["start"],"summary":"시작 전 알아둘 점","tags":"실수 주의사항 초보","url":"https://gall.dcinside.com/rollthechess/2416083"},
  {"id":"adventure","title":"모험회 뉴비 가이드","topics":["daily","base"],"summary":"모험회 입문","tags":"뉴비 파견","url":"https://gall.dcinside.com/rollthechess/2340920"},
  {"id":"spell","title":"뉴비용 프론티어 스펠 가이드","topics":["battle"],"summary":"프론티어 스펠 입문","tags":"프티 아티팩트","url":"https://gall.dcinside.com/rollthechess/2567141"},
  {"id":"artifact","title":"감투·단도 잘 뽑는 법","topics":["battle"],"summary":"아티팩트와 스펠 선택","tags":"프티 프론티어 감투 단도","url":"https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=3680229"},
  {"id":"garden","title":"캬롯의 정원이란?","topics":["base"],"summary":"정원 콘텐츠 기초","tags":"당근 캐롯 캬롯","url":"https://gall.dcinside.com/rollthechess/4027973"},
  {"id":"upgrade","title":"캬롯의 정원 업그레이드 순서","topics":["base","growth"],"summary":"정원에서 먼저 올릴 것","tags":"당근 캐롯 업글","url":"https://gall.dcinside.com/rollthechess/3632970"},
  {"id":"farm","title":"평일농장 상점 구매 우선순위","topics":["base","money"],"summary":"평일농장에서 먼저 살 것","tags":"농장 구매 효율","url":"https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=3918604"},
  {"id":"frontier","title":"프티 주요 픽 및 템 분배","topics":["battle","hero"],"summary":"프론티어 사도 선택과 아이템","tags":"프티 템분배 아이템 픽","url":"https://gall.dcinside.com/rollthechess/3806227"},
  {"id":"abyss","title":"심해 대격돌 올인원 공략집","topics":["battle"],"summary":"심해 대격돌 공략 모음","tags":"심해 대격돌 보스","url":"https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=3801273"},
  {"id":"pay","title":"핵과금 가이드(참조)","topics":["money"],"summary":"3주년 기준 참고 자료","tags":"패키지 지출 현질","url":"https://gall.dcinside.com/rollthechess/3737942"},
  {"id":"elief","title":"무료 엘리프 취득 정보 정리","topics":["money"],"summary":"무료 엘리프를 얻는 곳","tags":"엘리프 수급 무과금","url":"https://gall.dcinside.com/rollthechess/4036911"},
  {"id":"beginner","title":"뉴비 필독 가이드","topics":["start"],"summary":"갤러리의 뉴비 가이드 원문","tags":"뉴비 뉴비가이드 초보 리세 육성 일일 숙제 입문","url":"https://gall.dcinside.com/mgallery/board/view?id=rollthechess&no=2350355"},
  {"id":"story","title":"스토리 길라잡이","topics":["story"],"summary":"감상 순서와 가이드맵","tags":"세계관 스토리 순서","url":"https://gall.dcinside.com/mgallery/board/view?id=rollthechess&no=2944666"},
  {"id":"treasure","title":"애장품 공략","topics":["hero"],"summary":"사도별 애장품","tags":"애장품 사도","url":"https://gall.dcinside.com/rollthechess/3877086"},
  {"id":"utilities","title":"유틸 모음","topics":["tools"],"summary":"트릭컬 도우미와 패키지 효율 계산기","tags":"스킬 가이드 유틸리티 도구","url":"https://gall.dcinside.com/mgallery/board/view?id=rollthechess&no=3147896"},
  {"id":"pve","title":"PvE 공략","topics":["battle"],"summary":"보스 패턴과 추천 덱","tags":"피브이이 조합","url":"https://gall.dcinside.com/mgallery/board/view?id=rollthechess&no=2347028"},
  {"id":"headquarters","title":"교단 본부 공략","topics":["base"],"summary":"연구와 생산, 수집품","tags":"교단 본부 생산 연구 수집품","url":"https://gall.dcinside.com/mgallery/board/view?id=rollthechess&no=2347025"}
];

// 뉴비 가이드의 읽는 순서. 앞의 14개 글만 번호를 표시한다.
const study = [
  {"title":"리세 가이드","ids":["macro","manual","pick"]},
  {"title":"필수 정보","ids":["level","board","rank","currency","lunch"]},
  {"title":"매일 할 일","ids":["tasks","daily-shop"]},
  {"title":"뉴비 팁","ids":["tips","adventure"]},
  {"title":"아티팩트 / 스펠","ids":["spell","artifact"]},
  {"title":"성장 콘텐츠","ids":["garden","upgrade","farm"]},
  {"title":"전투 콘텐츠","ids":["frontier","abyss"]},
  {"title":"기타 공략","ids":["pay","elief"]}
];

const official = [
  {"icon":"x","title":"X (트위터)","url":"https://x.com/Trickcal_Re"},
  {"icon":"cafe","title":"공식 카페","url":"https://cafe.naver.com/trickcal"},
  {"icon":"youtube","title":"유튜브","url":"https://www.youtube.com/@epidgames6350"},
  {"icon":"instagram","title":"인스타그램","url":"https://www.instagram.com/trickcal.revive/#"},
  {"icon":"note","title":"트릭컬 노트","url":"https://note.trickcal.com/board"},
  {"icon":"shop","title":"공식 스토어","url":"https://shop.trickcal.com/"}
];
