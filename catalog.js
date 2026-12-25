// 공략과 분류는 여기에서만 편집합니다. 저장한 책갈피가 유지되도록 id를 고정하세요.
const catalog = {
  "topics": {
    "start": "입문 · 리세",
    "daily": "일일 숙제",
    "story": "스토리",
    "hero": "사도",
    "growth": "육성",
    "battle": "전투",
    "base": "교단",
    "money": "재화 · 상점",
    "tools": "볼갤 유틸"
  },

  "sections": {
    "reroll": "리세 가이드",
    "basics": "필수 정보",
    "routine": "매일 할 일",
    "tips": "뉴비 팁",
    "spells": "아티팩트 / 스펠",
    "growth": "성장 콘텐츠",
    "battle": "전투 콘텐츠",
    "etc": "기타 공략"
  },

  "suggestions": ["tasks", "macro", "board"],
  "indexGroups": [
    {
      "id": "newbie",
      "label": "뉴비",
      "name": "뉴비 공략",
      "caption": "리세 · 기본 육성 · 첫 전투",
      "cover": "welcome",
      "picture": "start",
      "rows": [
        [
          "리세 매크로",
          "설치 · 사용법",
          "macro"
        ],
        [
          "스킬 가이드",
          "리세 · 사도 추천",
          "pick"
        ],
        [
          "뉴비 필독 가이드",
          "기존 목차 순서로 보기",
          "#begin",
          "beginner"
        ]
      ]
    },
    {
      "id": "advanced",
      "label": "심화",
      "name": "심화 공략",
      "caption": "성장 효율 · 고난도 전투",
      "cover": "lab",
      "picture": "lab",
      "rows": [
        [
          "사도 · 육성",
          "애장품 · 랭크작 · 도시락",
          "#topic/build/advanced",
          "treasure"
        ],
        [
          "전투 콘텐츠",
          "PvE · 프티 · 심해 대격돌",
          "#topic/battle/advanced",
          "pve"
        ],
        [
          "교단 성장",
          "캬롯의 정원 업그레이드",
          "#topic/base/advanced",
          "upgrade"
        ]
      ]
    },
    {
      "id": "common",
      "label": "공통",
      "name": "공통 자료",
      "caption": "숙제 · 상점 · 유틸",
      "cover": "tools",
      "picture": "tools",
      "rows": [
        [
          "매일 할 일",
          "일일 숙제 · 일일 상점",
          "#topic/daily/common",
          "tasks"
        ],
        [
          "재화 · 상점",
          "엘리프 · 구매 우선순위",
          "#topic/money/common",
          "elief"
        ],
        [
          "볼갤 유틸",
          "도우미 · 효율 계산기",
          "utilities"
        ],
        [
          "스토리 길라잡이",
          "감상 순서 · 가이드맵",
          "story"
        ]
      ]
    }
  ],

  "guides": [
    {"id":"macro","audience":"newbie","imageX":34,"title":"리세 매크로","topics":["start","tools"],"summary":"설치와 사용법","tags":"리세마라 자동 매크로 자동리세","url":"https://gall.dcinside.com/mgallery/board/view?id=rollthechess&no=2569557","section":"reroll","no":1},
    {"id":"manual","audience":"newbie","imageX":51,"title":"손리세 방법","topics":["start"],"summary":"직접 리세마라 하는 법","tags":"리세 손리세 수동 수동리세","url":"https://gall.dcinside.com/rollthechess/2631593","section":"reroll","no":2},
    {"id":"pick","audience":"newbie","imageX":50,"title":"리세·스킬·사도 추천 가이드","topics":["start","hero","tools"],"summary":"리세 추천과 사도별 스킬","tags":"스킬표 추천표 리세마라 사도추천","url":"https://mediate1082.github.io/Trickal-Revive-Skill-Guide-Beta-0.8/","section":"reroll","no":3},
    {"id":"level","audience":"newbie","imageX":48,"title":"뉴비 성장 길라잡이","topics":["start","growth"],"summary":"처음 시작할 때의 성장 순서","tags":"초보 육성 입문","url":"https://gall.dcinside.com/rollthechess/2859655","section":"basics","no":4},
    {"id":"board","audience":"newbie","imageX":86,"title":"보드 색칠 가이드","topics":["growth"],"summary":"보드 색칠과 성장","tags":"황크 색칠공부 황금크레용","url":"https://gall.dcinside.com/rollthechess/2628374","section":"basics","no":5},
    {"id":"rank","audience":"advanced","imageX":47,"title":"랭크작","topics":["growth","hero"],"summary":"사도 랭크 올리기","tags":"랭크 장비 랭크업","url":"https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=318164","section":"basics","no":6},
    {"id":"currency","audience":"newbie","imageX":51,"title":"트릭컬 재화 공략","topics":["money"],"summary":"재화 종류와 사용처","tags":"돈 골드","url":"https://m.dcinside.com/board/rollthechess/2677441","section":"basics","no":7},
    {"id":"lunch","audience":"advanced","imageX":87,"title":"도시락 싸기 공략","topics":["growth"],"summary":"도시락 준비 방법","tags":"장비","url":"https://gall.dcinside.com/rollthechess/2695387","section":"basics","no":8},
    {"id":"tasks","audience":"common","imageX":47,"title":"일일 숙제","topics":["daily"],"summary":"매일 챙길 일 정리","tags":"일퀘 루틴 숙제 일일퀘스트 데일리","url":"https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=2636403","section":"routine","no":9},
    {"id":"daily-shop","audience":"common","imageX":51,"title":"일일 상점","topics":["daily","money"],"summary":"매일 확인하는 상점","tags":"구매 일상 루틴 상점 리셋","url":"https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=2630189","section":"routine","no":10},
    {"id":"tips","audience":"newbie","imageX":53,"title":"뉴비 주의사항","topics":["start"],"summary":"시작 전 알아둘 점","tags":"실수 주의사항 초보","url":"https://gall.dcinside.com/rollthechess/2416083","section":"tips","no":11},
    {"id":"adventure","audience":"newbie","imageX":25,"title":"모험회 뉴비 가이드","topics":["daily","base"],"summary":"모험회 입문","tags":"뉴비 파견","url":"https://gall.dcinside.com/rollthechess/2340920","section":"tips","no":12},
    {"id":"spell","audience":"newbie","imageX":79,"title":"뉴비용 프론티어 스펠 가이드","topics":["battle"],"summary":"프론티어 스펠 입문","tags":"프티 아티팩트","url":"https://gall.dcinside.com/rollthechess/2567141","section":"spells","no":13},
    {"id":"artifact","audience":"advanced","imageX":39,"title":"감투·단도 잘 뽑는 법","topics":["battle"],"summary":"아티팩트와 스펠 선택","tags":"프티 프론티어 감투 단도","url":"https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=3680229","section":"spells","no":14},
    {"id":"garden","audience":"newbie","imageX":51,"title":"캬롯의 정원이란?","topics":["base"],"summary":"정원 콘텐츠 기초","tags":"당근 캐롯 캬롯","url":"https://gall.dcinside.com/rollthechess/4027973","section":"growth"},
    {"id":"upgrade","audience":"advanced","imageX":75,"title":"캬롯의 정원 업그레이드 순서","topics":["base","growth"],"summary":"정원에서 먼저 올릴 것","tags":"당근 캐롯 업글","url":"https://gall.dcinside.com/rollthechess/3632970","section":"growth"},
    {"id":"farm","audience":"common","imageX":0,"title":"평일농장 상점 구매 우선순위","topics":["base","money"],"summary":"평일농장에서 먼저 살 것","tags":"농장 구매 효율 평농","url":"https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=3918604","section":"growth"},
    {"id":"frontier","audience":"advanced","imageX":41,"title":"프티 주요 픽 및 템 분배","topics":["battle","hero"],"summary":"프론티어 사도 선택과 아이템","tags":"프티 템분배 아이템 픽 프론티어","url":"https://gall.dcinside.com/rollthechess/3806227","section":"battle"},
    {"id":"abyss","audience":"advanced","imageX":45,"title":"심해 대격돌 올인원 공략집","topics":["battle"],"summary":"심해 대격돌 공략 모음","tags":"심해 대격돌 보스","url":"https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=3801273","section":"battle"},
    {"id":"pay","audience":"common","imageX":46,"title":"핵과금 가이드(참조)","topics":["money"],"summary":"3주년 기준 참고 자료","tags":"패키지 지출 현질","url":"https://gall.dcinside.com/rollthechess/3737942","section":"etc","basis":"3주년"},
    {"id":"elief","audience":"common","imageX":41,"title":"무료 엘리프 취득 정보 정리","topics":["money"],"summary":"무료 엘리프를 얻는 곳","tags":"엘리프 수급 무과금","url":"https://gall.dcinside.com/rollthechess/4036911","section":"etc"},
    {"id":"beginner","audience":"newbie","imageX":10,"title":"뉴비 필독 가이드","topics":["start"],"summary":"갤러리의 뉴비 가이드 원문","tags":"뉴비 뉴비가이드 초보 리세 육성 일일 숙제 입문","url":"https://gall.dcinside.com/mgallery/board/view?id=rollthechess&no=2350355"},
    {"id":"story","audience":"common","imageX":52,"title":"스토리 길라잡이","topics":["story"],"summary":"감상 순서와 가이드맵","tags":"세계관 스토리 순서","url":"https://gall.dcinside.com/mgallery/board/view?id=rollthechess&no=2944666"},
    {"id":"treasure","audience":"advanced","imageX":51,"title":"애장품 공략","topics":["hero"],"summary":"사도별 애장품","tags":"애장품 사도 애장","url":"https://gall.dcinside.com/rollthechess/3877086"},
    {"id":"utilities","audience":"common","imageX":2,"title":"유틸 모음","topics":["tools"],"summary":"트릭컬 도우미와 패키지 효율 계산기","tags":"스킬 가이드 유틸리티 도구 패키지효율 계산기","url":"https://gall.dcinside.com/mgallery/board/view?id=rollthechess&no=3147896"},
    {"id":"pve","audience":"advanced","imageX":47,"title":"PvE 공략","topics":["battle"],"summary":"보스 패턴과 추천 덱","tags":"피브이이 조합 덱추천","url":"https://gall.dcinside.com/mgallery/board/view?id=rollthechess&no=2347028"},
    {"id":"headquarters","audience":"common","imageX":47,"title":"교단 본부 공략","topics":["base"],"summary":"연구와 생산, 수집품","tags":"교단 본부 생산 연구 수집품","url":"https://gall.dcinside.com/mgallery/board/view?id=rollthechess&no=2347025"}
  ],

  "official": [
    {"icon":"x","title":"X (트위터)","url":"https://x.com/Trickcal_Re"},
    {"icon":"cafe","title":"공식 카페","url":"https://cafe.naver.com/trickcal"},
    {"icon":"youtube","title":"유튜브","url":"https://www.youtube.com/@epidgames6350"},
    {"icon":"instagram","title":"인스타그램","url":"https://www.instagram.com/trickcal.revive/#"},
    {"icon":"note","title":"트릭컬 노트","url":"https://note.trickcal.com/board"},
    {"icon":"shop","title":"공식 스토어","url":"https://shop.trickcal.com/"}
  ]
};
