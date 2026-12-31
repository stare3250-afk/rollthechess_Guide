// Source: https://github.com/mediate1082/trickcal-guide @ 590da670783f905bec50e13f3842b923953a922c
// DB.csv, low_skill_DB, high_skill_DB, normal_Atk_DB, aside_DB, Usage_DB, sp_DB and Recommend_Chara.
// 초반 침략 기준. 기존 순서를 유지하고 신규 사도는 끝에 추가한다.
// 이름, 성격, 배치, 침략 역할, 별명, 공격, 사진, 평가 수치, 태생 성급, 엘다인, 선택 속성
// 어사이드·고학년 제외. 저학년 Lv.1 첫 사용과 기본 공격 2회 기준. 중첩은 첫 적용만.
// 기초 수치는 https://wiki.cheeky.tsuncloud.com/korea/apostles 의 KR Base stats Lv.1.
// hit [공격력(미확인 null), 평타 %, 저학년 %] / recovery [공격력, 대상 HP %, 공격력 계수 합계 %]
// healCap은 단발 회복의 강도 상한. 노어사 피코라는 강화 공격에 추가 회복이 없다.
// effect 지원 강도(0~10), reach 적용 범위(0~7), steady 재현성(0~8), extra 부가 기여(0~10).
// invasionPick은 사도 가이드의 침략 및 리세 딜러 추천에 모두 있는 엘다인이다. 성장 가점에만 사용한다.
// hitSP 타수당 SP(기본 1), recharge [공격 횟수, 회복량], refund 적 한 명 기준 회수 비율.
// feed 아군 SP 지원, pause 회복 정지 틱, openOnly 최초 충전만 비교. credited는 지속 힐 인정 횟수.
// waveRevive는 저학년 사용 후 웨이브당 한 번 가능한 자기 부활. 아군 회복과 구분한다.
// investment는 다른 콘텐츠에서의 육성 활용도 가점. 어사이드 스킬과 별개로 평가.
// standout은 3성과 경쟁할 2성. 첫 시전은 opening [최대 SP, 시작 SP, 틱당 SP]에서 계산.
// area 광역, sp 아군 SP, taunt 도발, aid 보조 회복, conditional 조건부 보호막
// heal.frontMiss는 전열에 닿지 않을 때 제외할 회복 가점이다. cast는 저학년, all은 주변 강화 공격까지 포함한다.
// heal은 확정 아군 회복 보유 시에만 존재. duration 지속 초, conditional 조건부 지속, burst 분할 횟수,
// every는 일반적인 공격 회복 주기, gearExempt는 일반 우이의 장비 예외.
// hpProc은 어사이드 없이 아군의 최대 HP를 기준으로 회복하거나 HP를 전부 채우는 강화 공격이다.
// full은 잃은 HP만큼 회복하며, below 미만 1명을 고른다. mitigation은 해당 대상의 피감 [% , 초]다.
// pct는 1회 또는 초당 비율, targets는 추정 대상 수, attacks는 공격 수, hits는 피격 수, interval은 시간 조건.
// shield [체력 %, 초, 대상, 제한 열]
// damageCap은 큰 직접 피해의 상한(대상 최대 HP %). 주 역할에만 반영하며 전원 피감 가점과 구분한다.
// guard [아군 받는 피해 감소 %, 초, 대상, 피해 유형 제한]. 전이·적 약화는 제외.
// all만 전원 피감. wide 넓은 아군 영역, nearby 근처, enemyZone 적 위치, front 전열.
// low1·low3 남은 HP 비율 순, priority 최대 HP·공격력 기준, random 무작위.
// 탱커 stats [HP, 치저, 치피저]. 아군 물방·마방과 그 증감은 제외한다.
// defDown [적 방어력 감소, 지속 초]. 보호막이 끝나야 발동하는 광역 방어력 감소.
// enhance [기존 계수, 강화 계수, 환산 횟수]. 피격 조건은 보수적으로 0.5회만 인정한다.
// laneEffects [후열, 중열, 전열]. 실제 배치된 열 하나만 적용한다. upgrade는 enhance와 같은 형식.
// points는 역할 가점, twoDealers는 딜러 2명 이상일 때의 추가점. 전열 죠안은 광역 부재 시 파티 가점도 받는다.
// 영티 전열은 평타 2회 계수 차이와 생존 2점. 후열은 안정적인 광역 공격을 5점으로 평가하고 고학년 효과는 제외한다.
// heal·basicHeal은 최대 HP %, lostHeal은 잃은 HP %, regen은 [초당 최대 HP %, 초].
// barrier·reduce·teamHP·help·decoy는 [%, 초, 범위]. allyHeal [공격력, 초당 계수 %, 초, 인원].
// help는 대표 아군 강화나 적 약화. control·immune·weaken은 도발/기절, 디버프 면역, 소음 지속 초.
// 자신과 아군 모두에게 적용되는 보호막은 shield, 전원 피감은 guard 수치를 공유한다.
// 침략 평가 전용. invasionDelta는 위치와 발동 조건에 따른 개인 점수 조정.
// castCredit은 왕복 중 적중을 인정하는 비율. roaming은 자기 보호막을 절반만
// 평가하고 아군 보호 점수를 전열 동료가 있는 편성에서만 더한다.
// areaPoints는 보조 2, 제한 3. 기존 주력 광역은 5로 계산한다.
const rows=[
 ["가비아","순수","중열","서포터",[],"마법","gabia",{"effect":10,"reach":5,"steady":7,"extra":2},2,false,{"shield":[47,6,2,""],"opening":[400,300,24],"standout":true,"hitSP":0}],
 ["나이아","순수","중열","서포터",[],"마법","naia",{"recovery":[105,0,4480],"reach":3,"steady":7,"extra":4},3,false,{"heal":{"burst":20},"opening":[240,0,42]}],
 ["다야","순수","후열","딜러",[],"마법","daya",{"hit":[133,45,236],"reach":4,"steady":6,"extra":2},3,false,{"opening":[370,0,24],"area":1,"areaPoints":3}],
 ["델리아","순수","전열","딜러",[],"물리","delia",{"hit":[138,150,350],"reach":4,"steady":3,"extra":4},3,false,{"area":1,"opening":[400,200,25]}],
 ["라이카","순수","전열","딜러",[],"물리","laika",{"hit":[128,150,0],"reach":2,"steady":5,"extra":6},3,false,{"opening":[510,390,30],"guard":[30,12,"front","magic"]}],
 ["란","순수","후열","딜러",["란아가"],"마법","ran",{"hit":[133,80,460],"reach":6,"steady":5,"extra":3},3,true,{"area":1,"opening":[390,210,30],"invasionDelta":1,"invasionReason":"평타와 저학년 모두 광역"}],
 ["로네","순수","전열","탱커",[],"물리","rohne",{"stats":[1861,144,151],"reduce":[35,7]},2,false,{"opening":[370,0,18],"guard":[37,6,"low1"]}],
 ["마고","순수","중열","서포터",[],"마법","mago",{"recovery":[74,0,876],"reach":7,"steady":6,"extra":0},2,false,{"heal":{"duration":8},"opening":[400,0,22]}],
 ["마요(멋짐)","순수","중열","딜러",["마멋","멋마요"],"물리","mayo-cool",{"hit":[133,110,1250],"reach":5,"steady":6,"extra":2},3,false,{"area":1,"opening":[400,120,40],"areaPoints":3}],
 ["뮤트","순수","후열","서포터",[],"마법","mute",{"effect":6,"reach":2,"steady":3,"extra":2},3,false,{"opening":[480,0,15],"sp":1,"hitSP":0}],
 ["비비","순수","전열","탱커",[],"마법","vivi",{"stats":[2745,271,250],"barrier":[27,6],"basicHeal":8,"defDown":[1500,16]},3,true,{"opening":[300,40,20]}],
 ["빅우드","순수","전열","탱커",[],"물리","bigwood",{"stats":[1608,130,139],"barrier":[102,6],"only":"magic"},2,false,{"opening":[360,80,21],"standout":true}],
 ["사리","순수","중열","딜러",[],"물리","sari",{"hit":[65,45,115],"reach":1,"steady":4,"extra":1},1,false,{"opening":[400,0,21]}],
 ["셰럼","순수","전열","탱커",[],"마법","sherum",{"stats":[2279,158,238],"reduce":[3,10],"help":[11,10,2]},3,false,{"opening":[350,175,25],"guard":[3,10,"nearby"]}],
 ["스패럿","순수","후열","서포터",["앵무"],"물리","sparrot",{"recovery":[123,18,0],"reach":7,"steady":8,"extra":6},3,false,{"heal":{"duration":8},"opening":[300,0,35]}],
 ["스피키","순수","후열","서포터",[],"마법","speaki",{"effect":7,"reach":2,"steady":7,"extra":1},2,false,{"sp":1,"opening":[370,0,37],"feed":{"target":"leader","fraction":0.176,"duration":1}}],
 ["아이리스","순수","후열","딜러",[],"물리","iris",{"hit":[null,50,900],"reach":1,"steady":6,"extra":3},3,false,{"opening":[400,0,25]}],
 ["아일라","순수","중열","서포터",[],"마법","ayla",{"effect":10,"reach":7,"steady":8,"extra":5},3,false,{"aid":"기본","shield":[45,8,3,""],"opening":[350,250,25],"hpProc":{"pct":10,"attacks":3,"targets":2,"note":"세 번째 공격마다 체력 비율이 낮은 두 명에게 10%씩"}}],
 ["알레트","순수","전열","탱커",[],"물리","allet",{"stats":[1511,164,139],"control":4},1,false,{"opening":[400,0,18]}],
 ["에르핀","순수","후열","딜러",[],"마법","erpin",{"hit":[114,55,350],"reach":4,"steady":5,"extra":1},3,false,{"area":1,"opening":[400,0,20]}],
 ["에르핀(왕도)","순수","중열","딜러",["왕르핀"],"마법","erpin-royale",{"hit":[148,350,12000],"reach":7,"steady":8,"extra":10},3,true,{"invasionPick":true,"area":1,"opening":[600,400,40],"openOnly":true}],
 // 양산은 최고 공격력 아군 주변에만 퍼져 전열 회복이 불안정하다. 자기 회복을 전열 지원으로 세지 않는다.
 ["오팔","순수","중열","서포터",[],"물리","opal",{"recovery":[103,0,2160],"reach":3,"steady":3,"extra":4},3,false,{"conditional":true,"heal":{"frontMiss":"cast","duration":10},"opening":[360,90,30],"hitSP":2}],
 ["이드(재활)","순수","전열","탱커",["재이드"],"마법","ed-rehab",{"stats":[2743,238,268],"help":[30,8,2]},3,false,{"aid":"조건부","opening":[440,220,20],"invasionDelta":1,"invasionReason":"파동이 닿은 아군과 흔적 위 아군","areaPoints":2}],
 ["캐시","순수","후열","딜러",[],"물리","kathy",{"hit":[133,90,700],"reach":5,"steady":6,"extra":4},3,false,{"area":1,"opening":[400,150,20],"areaPoints":3}],
 ["캬롯","순수","후열","서포터",[],"마법","kyarot",{"effect":7,"reach":3,"steady":4,"extra":3},3,false,{"sp":1,"opening":[360,160,30],"guard":[16,8,"nearby"],"feed":{"target":"near","every":4,"flat":12},"areaPoints":2}],
 ["큐이","순수","중열","서포터",[],"마법","kyuri",{"recovery":[38,0,510],"reach":2,"steady":6,"extra":0},1,false,{"heal":{},"opening":[400,0,32]}],
 ["헤일리","순수","중열","딜러",[],"물리","haley",{"hit":[124,85,318],"reach":5,"steady":5,"extra":2},3,false,{"area":1,"opening":[400,340,30],"hitSP":2}],
 ["그윈","냉정","전열","서포터",[],"마법","guin",{"effect":5,"reach":5,"steady":4,"extra":3},3,false,{"opening":[450,270,18]}],
 ["니콜","냉정","후열","딜러",[],"물리","nicole",{"hit":[143,100,990],"reach":6,"steady":7,"extra":5},3,false,{"area":1,"opening":[400,200,25]}],
 ["디아나(왕년)","냉정","전열","딜러",["왕디"],"물리","diana-yester",{"hit":[153,90,780],"reach":6,"steady":5,"extra":4,"enhance":[0,480,0.5]},3,true,{"area":1,"opening":[400,100,25],"invasionDelta":-2,"invasionReason":"도끼 광역과 균열 위의 적"}],
 ["레이지","냉정","후열","딜러",[],"물리","lazy",{"hit":[68,50,115],"reach":6,"steady":6,"extra":0},1,false,{"area":1,"opening":[400,0,20]}],
 ["레테","냉정","전열","탱커",[],"물리","lethe",{"stats":[1815,148,158],"regen":[4.75,6]},2,false,{"opening":[450,0,26]}],
 ["리코타","냉정","전열","탱커",["리황"],"물리","ricota",{"stats":[2279,238,258],"reduce":[33,3],"help":[12,6,2],"allyHeal":[123,324,3,2],"recovery":[123,0,972],"reach":4,"steady":6},3,false,{"opening":[400,300,25],"heal":{"duration":3}}],
 ["멜루나","냉정","후열","서포터",[],"마법","meluna",{"effect":1,"reach":7,"steady":0,"extra":0},3,false,{"aid":"조건부","opening":[400,0,30]}],
 ["바롱","냉정","전열","딜러",["재미의왕"],"마법","barong",{"hit":[130,80,315],"reach":1,"steady":4,"extra":3},3,false,{"opening":[240,160,40]}],
 ["베니(베니)","냉정","후열","딜러",["뻬니"],"물리","beni-beni",{"hit":[133,120,437],"reach":5,"steady":5,"extra":3},3,false,{"area":1,"opening":[400,250,25]}],
 ["벨벳","냉정","전열","탱커",["얼탱"],"물리","velvet",{"stats":[2779,149,143],"reduce":[19,4],"only":"physical","control":4},3,false,{"taunt":1,"opening":[400,0,26],"areaPoints":2}],
 ["시저","냉정","중열","서포터",[],"마법","scizor",{"effect":5,"reach":1,"steady":4,"extra":2},3,false,{"aid":"기본","opening":[400,250,25],"hpProc":{"pct":7.5,"interval":true,"front":true,"note":"일정 시간마다 가까운 전열 한 명에게 7.5%와 매초 2.5% 지속 회복"}}],
 ["실라","냉정","후열","딜러",[],"물리","sylla",{"hit":[126,70,390],"reach":1,"steady":7,"extra":1},3,false,{"opening":[290,0,23]}],
 ["아라그니아","냉정","중열","서포터",[],"마법","aragnia",{"recovery":[93,40,0],"reach":7,"steady":8,"extra":5},3,false,{"heal":{},"opening":[300,250,35],"hpProc":{"pct":20,"attacks":2,"note":"두 번째 공격마다 체력 비율이 가장 낮은 한 명에게 20%"},"pearls":true}],
 ["아멜리아","냉정","후열","서포터",[],"물리","amelia",{"effect":5,"reach":6,"steady":5,"extra":2},3,false,{"opening":[400,0,27],"areaPoints":2}],
 ["아야","냉정","중열","딜러",[],"마법","aya",{"hit":[123,100,360],"reach":6,"steady":7,"extra":6},3,true,{"area":1,"opening":[480,400,50],"refund":0.2}],
 ["아이시아","냉정","후열","딜러",["회장님"],"마법","eisia",{"hit":[133,100,2100],"reach":6,"steady":7,"extra":0},3,false,{"area":1,"opening":[350,175,25]}],
 ["에스피","냉정","후열","서포터",[],"마법","espi",{"effect":6,"reach":2,"steady":6,"extra":4},2,false,{"opening":[400,200,24]}],
 ["엘레나","냉정","중열","딜러",["시장님"],"물리","elena",{"hit":[114,75,315],"reach":5,"steady":6,"extra":3},3,false,{"area":1,"opening":[350,0,25],"formation":"amelia"}],
 ["우이(기억)","냉정","후열","서포터",["우기","우억","냉우이","기억우이","냉이"],"마법","ui-memory",{"effect":4,"reach":3,"steady":1,"extra":7},3,true,{"opening":[260,180,40],"damageCap":15,"sp":1,"feed":{"target":"leader","rate":0.33,"duration":3},"hitSP":0}],
 ["이드","냉정","전열","탱커",[],"마법","ed",{"stats":[2859,278,278],"barrier":[48,12]},3,true,{"conditional":true,"opening":[540,360,24],"invasionDelta":2,"invasionReason":"자기 보호막과 다른 아군의 치명상 방지"}],
 // 눈가림의 적용 범위를 보수적으로 평가하되 광역 딜러 역할은 유지한다.
 ["잉클","냉정","후열","딜러",["잉잉"],"마법","inkle",{"hit":[133,115,633],"reach":5,"steady":7,"extra":7},3,false,{"area":1,"opening":[360,180,30]}],
 ["제이드","냉정","중열","딜러",[],"마법","jade",{"hit":[95,55,291],"reach":5,"steady":3,"extra":0},3,false,{"area":1,"opening":[450,0,23]}],
 ["칸타","냉정","중열","딜러",[],"물리","canta",{"hit":[100,85,400],"reach":5,"steady":6,"extra":1},2,false,{"area":1,"opening":[400,200,40],"hitSP":2,"areaPoints":3}],
 ["코미(수영복)","냉정","중열","서포터",["수코미"],"마법","kommy-swim",{"recovery":[113,0,276],"reach":2,"steady":5,"extra":3},3,false,{"heal":{"every":1},"opening":[420,240,30]}],
 ["코페","냉정","중열","딜러",[],"마법","coffe",{"hit":[133,50,0],"reach":1,"steady":3,"extra":1},3,false,{"opening":[360,0,60]}],
 ["파트라","냉정","전열","딜러",[],"물리","patula",{"hit":[53,55,135],"reach":1,"steady":5,"extra":1},1,false,{"opening":[450,0,24]}],
 ["프리클","냉정","중열","딜러",["뿌링클"],"마법","fricle",{"hit":[92,60,420],"reach":5,"steady":4,"extra":1},3,false,{"area":1,"opening":[400,0,36],"hitSP":0}],
 ["피코라","냉정","후열","서포터",[],"마법","picora",{"recovery":[113,0,700],"healCap":5,"reach":4,"steady":3,"extra":3},3,false,{"heal":{},"opening":[300,120,30],"guard":[11,8,"low3","physical"]}],
 ["네르","광기","전열","서포터",[],"마법","ner",{"effect":7,"reach":7,"steady":7,"extra":0},3,false,{"opening":[510,255,34],"invasionDelta":1,"invasionReason":"아군 전체 피해량 증가"}],
 ["네티","광기","전열","탱커",[],"물리","neti",{"stats":[2511,238,238]},3,false,{"shield":[45,10,3,""],"opening":[300,150,25]}],
 // 보호막은 중열 전용이고 전열의 장판·강화 공격 회복은 거리에 좌우된다.
 ["다야(퓨어샤인)","광기","중열","서포터",["퓨다야","퓨어샤인"],"마법","daya-pureshine",{"recovery":[118,45.0,0],"reach":4,"steady":5,"extra":6},3,false,{"heal":{"frontMiss":"all","duration":6},"shield":[32,6,1,"중열"],"opening":[300,0,25],"hpProc":{"pct":30,"attacks":4,"targets":2,"note":"네 번째 공격마다 주변 아군에게 30%씩 · 두 명 기준"},"formation":"row"}],
 ["디아나","광기","중열","서포터",[],"마법","diana",{"recovery":[87,10,1082],"reach":7,"steady":7,"extra":1},3,false,{"heal":{},"opening":[400,160,40]}],
 ["로니","광기","중열","딜러",[],"물리","ronnie",{"hit":[143,200,200],"reach":4,"steady":5,"extra":3},3,false,{"area":1,"opening":[400,325,25]}],
 ["롤렛","광기","후열","딜러",[],"마법","rollett",{"hit":[133,55,280],"reach":4,"steady":5,"extra":1},3,false,{"area":1,"opening":[450,150,30],"hitSP":2}],
 ["리뉴아","광기","중열","딜러",["좍","슝좍","슝좍이","리슝좍"],"물리","renewa",{"hit":[145,90,400],"reach":7,"steady":7,"extra":6},3,true,{"invasionPick":true,"area":1,"opening":[200,80,40],"hitSP":2}],
 ["리츠","광기","전열","딜러",[],"물리","leets",{"hit":[108,75,100],"reach":5,"steady":3,"extra":4},3,false,{"area":1,"opening":[260,0,20]}],
 ["림(혼돈)","광기","후열","딜러",["광림","혼림"],"물리","rim-chaos",{"hit":[138,100,600],"reach":6,"steady":1,"extra":0,"castCredit":0.5},3,false,{"area":1,"opening":[400,250,25],"invasionReason":"후열에서 적에게 이동한 뒤 복귀하며 공격","areaPoints":2}],
 ["마에스트로 2호","광기","전열","탱커",["마에"],"물리","maestromk2",{"stats":[2067,137,139]},2,false,{"shield":[36,6,3,""],"opening":[400,360,20],"standout":true}],
 ["마요","광기","후열","딜러",[],"물리","mayo",{"hit":[60,42,370],"reach":1,"steady":6,"extra":1},2,false,{"opening":[450,0,25]}],
 ["메죵","광기","후열","딜러",[],"물리","maison",{"hit":[66,50,138],"reach":1,"steady":5,"extra":0},1,false,{"opening":[400,0,20]}],
 ["벨리타","광기","후열","딜러",[],"마법","belita",{"hit":[96,70,360],"reach":6,"steady":6,"extra":0},3,false,{"area":1,"opening":[350,0,30],"invasionDelta":1,"invasionReason":"기본 공격과 저학년 모두 광역"}],
 ["셰이디","광기","전열","딜러",[],"물리","shady",{"hit":[90,95,593],"reach":1,"steady":4,"extra":3},3,false,{"opening":[350,245,15]}],
 ["스키아","광기","후열","딜러",[],"마법","skea",{"hit":[133,75,640],"reach":6,"steady":6,"extra":7},3,false,{"area":1,"opening":[400,200,25],"recharge":[3,50]}],
 ["시스트","광기","중열","딜러",[],"물리","sist",{"hit":[80,110,435],"reach":2,"steady":5,"extra":3},3,false,{"opening":[300,0,25]}],
 ["실비아","광기","전열","탱커",["은석","개볼빙"],"마법","silvia",{"stats":[2859,268,268],"regen":[6,30],"help":[56,30,2],"guest":[250,4,50]},3,true,{"investment":3,"conditional":true,"opening":[400,100,25],"pause":30}],
 ["아네트","광기","중열","서포터",[],"마법","arnet",{"effect":9,"reach":2,"steady":4,"extra":4},3,false,{"aid":"기본","opening":[400,200,25],"hpProc":{"pct":5,"seconds":6,"interval":true,"note":"일정 시간마다 체력 비율이 가장 낮은 한 명에게 6초간 매초 5%"},"pause":5,"invasionDelta":-1,"invasionReason":"5초간 피해량 1위 한 명"}],
 ["앨리스","광기","중열","딜러",[],"마법","alice",{"hit":[123,50,438],"reach":5,"steady":3,"extra":3},3,false,{"area":1,"opening":[370,0,26],"recharge":[4,40],"invasionDelta":1,"invasionReason":"두 가지 범위 공격 또는 무작위 적 3명"}],
 ["유미미","광기","후열","딜러",[],"물리","yumimi",{"hit":[66,60,285],"reach":1,"steady":6,"extra":0},1,false,{"opening":[400,0,20]}],
 ["이프리트","광기","전열","딜러",[],"마법","ifrit",{"hit":[61,55,170],"reach":5,"steady":5,"extra":1},2,false,{"area":1,"opening":[350,0,20]}],
 ["크레페(맛들림)","광기","중열","서포터",["크레페","맛레페"],"물리","crepe-tasteful",{"effect":6,"reach":5,"steady":5,"extra":1,"enhance":[150,450,2]},3,false,{"aid":"기본","opening":[210,170,35],"guard":[8,12,"nearby","ranged"],"openOnly":true}],
 ["클로에","광기","전열","탱커",["클황","건치"],"마법","chloe",{"stats":[2915,265,256],"barrier":[48,8]},3,true,{"opening":[400,240,16],"areaPoints":2}],
 // 후열 안정성 +2. 중열은 훈련 중 강화 공격이 매번 발동하지 않는 점을 감안해 강화 가점에서 1점을 뺀다.
 ["티그(영웅)","광기","전체열","딜러",["영티"],"물리","tig-hero",{"hit":[143,170,1280],"reach":6,"steady":6,"extra":4},3,true,{"area":1,"opening":[400,0,25],"laneEffects":[{"points":5,"label":"후열 광역","note":"후열에서 안정적으로 광역 공격을 이어갈 수 있어 세 배치 중 가장 높게 평가했어. 고학년 효과는 제외했어."},{"upgrade":[460,855,1],"points":-1,"label":"광역 강화","note":"훈련 중 강화 공격이 단일 460%에서 광역 855%로 바뀌어. 네 번마다 발동해 짧은 전투에선 불리해."},{"upgrade":[170,230,2],"points":2,"label":"자가 회복","note":"평타 230% · 최대 HP 55% 증가 · 매초 2.5%씩 4초 회복"}]}],
 ["폴랑","광기","후열","서포터",[],"물리","polan",{"recovery":[108,0,805],"reach":7,"steady":6,"extra":7},3,false,{"heal":{"every":3},"opening":[420,0,35],"areaPoints":2,"formation":"backDealer"}],
 ["피라","광기","후열","서포터",[],"물리","pira",{"effect":4,"reach":5,"steady":5,"extra":2},3,false,{"opening":[400,260,25]}],
 ["하이디","광기","후열","딜러",["개씨궁"],"물리","heidi",{"hit":[128,100,0],"reach":1,"steady":4,"extra":3},3,false,{"opening":[375,0,25],"pause":15,"invasionDelta":2,"invasionReason":"본인 강화, 주변 아군 수에 따라 눈속임 연장"}],
 ["헤일리(멀쩡)","광기","전열","탱커",[],"물리","haley-sane",{"stats":[2627,238,258],"heal":32,"reduce":[10]},3,false,{"taunt":1,"opening":[400,200,25],"areaPoints":2}],
 ["네르(빡침)","활발","후열","딜러",["네빡","빡르","활네르"],"물리","ner-rage",{"hit":[148,250,300],"reach":5,"steady":8,"extra":7},3,true,{"invasionPick":true,"area":1,"opening":[400,300,25]}],
 ["두두","활발","전열","서포터",["뜌"],"물리","dudu",{"effect":4,"reach":1,"steady":3,"extra":2},3,false,{"opening":[200,150,35]}],
 ["레비(졸업)","활발","전열","탱커",["레졸"],"물리","levi-graduate",{"stats":[2627,238,238],"heal":32,"immune":8,"help":[25,8,2]},3,false,{"opening":[400,0,25]}],
 ["루드","활발","전열","탱커",[],"물리","rude",{"stats":[1720,149,165],"heal":20,"weaken":8},3,false,{"opening":[510,300,20]}],
 ["루포","활발","중열","딜러",[],"물리","rufo",{"hit":[83,85,306],"reach":1,"steady":3,"extra":1},3,false,{"opening":[400,0,23]}],
 ["마리","활발","중열","딜러",["황금손"],"물리","marie",{"hit":[87,30,340],"reach":6,"steady":5,"extra":1},2,false,{"area":1,"opening":[400,0,17]}],
 ["마카샤","활발","중열","서포터",[],"마법","makasha",{"effect":3,"reach":1,"steady":1,"extra":1},3,false,{"opening":[400,200,20]}],
 // 분신 3개가 공격과 피격을 나눠 맡는 점을 초반 안정성에 반영한다.
 ["모모","활발","후열","딜러",["모황"],"마법","momo",{"hit":[118,100,540],"reach":7,"steady":8,"extra":10},3,false,{"area":1,"opening":[450,225,26]}],
 ["미로","활발","전열","탱커",[],"물리","miro",{"stats":[2511,238,238],"decoy":[60,14]},3,false,{"opening":[400,200,25]}],
 ["밍스","활발","전열","딜러",[],"물리","mynx",{"hit":[63,55,145],"reach":5,"steady":5,"extra":0},1,false,{"area":1,"opening":[350,0,18]}],
 ["바나","활발","후열","서포터",[],"물리","bana",{"effect":5,"reach":3,"steady":6,"extra":1},2,false,{"shield":[18,5,1,"후열"],"opening":[450,0,30],"areaPoints":2,"formation":"row"}],
 ["버터","활발","후열","딜러",[],"물리","butter",{"hit":[111,55,45],"reach":1,"steady":3,"extra":0},3,false,{"opening":[370,0,20]}],
 ["베니","활발","전열","딜러",[],"물리","beni",{"hit":[75,80,0],"reach":1,"steady":4,"extra":3},2,false,{"opening":[300,0,25]}],
 ["벨라","활발","전열","탱커",[],"마법","vela",{"stats":[2743,238,258],"teamHP":[30,7,3],"control":4},3,true,{"taunt":1,"waveRevive":true,"opening":[300,100,25]}],
 ["셀리네","활발","전열","탱커",[],"마법","selline",{"stats":[2395,158,258],"control":4.5},3,false,{"taunt":1,"opening":[480,260,30],"invasionDelta":2,"invasionReason":"관통 경로와 도착점 기절, 3타 자힐·도발"}],
 ["셰이디(역전)","활발","후열","서포터",["활이디","역셰","역전셰이디","역셰이디","역이디","역전할매"],"물리","shady-twisted",{"effect":6,"reach":5,"steady":2,"extra":3},3,false,{"aid":"조건부","opening":[400,120,40],"guard":[50,5,"random"],"hpProc":{"full":true,"below":75,"targets":1,"interval":true,"mitigation":[30,5],"observed":{"clip":[15.58,33.78],"remaining":[76,52],"solo":true,"url":"https://m.dcinside.com/board/rollthechess/4053324"},"note":"강평으로 HP 75% 미만인 다른 아군 중 무작위 한 명을 전부 회복하고 5초간 받는 피해를 30% 줄여. 후보가 없으면 자신에게 적용돼. 단독 전투에서 첫 발동은 약 14초 후, 다음 발동까지 약 24초였어. 한 구간만 측정해 고정 주기는 알 수 없어"}}],
 // 영역 안의 역할별 강화 효과를 반영한다. 피격 회복과 피감은 별도 계산하며 고학년 넉백은 제외한다.
 ["슈로","활발","전열","서포터",[],"물리","suro",{"effect":9,"reach":6,"steady":6,"extra":5},3,false,{"aid":"조건부","opening":[375,250,25],"guard":[25,6,"wide"],"hpProc":{"pct":24,"hits":3,"front":true,"note":"직접 피해를 세 번 받으면 체력 비율이 가장 낮은 전열 아군에게 24%"}}],
 ["슈팡","활발","후열","서포터",[],"마법","shoupan",{"recovery":[108,0,2228],"reach":5,"steady":6,"extra":3},3,false,{"heal":{"burst":4},"opening":[300,0,24],"hpProc":{"pct":25,"attacks":2,"note":"두 번째 공격마다 체력 비율이 가장 낮은 한 명에게 25%"},"invasionDelta":-1,"invasionReason":"배송 경로 주변과 두 번째 공격의 단일 회복"}],
 ["스피키(메이드)","활발","후열","딜러",["메피키"],"마법","speaki-maid",{"hit":[128,75,153],"reach":5,"steady":3,"extra":2},3,false,{"area":1,"opening":[400,200,25],"invasionDelta":1,"invasionReason":"무작위 물건 세 종류 모두 범위 공격"}],
 ["아르코","활발","중열","딜러",[],"물리","arco",{"hit":[128,70,440],"reach":6,"steady":7,"extra":4},3,false,{"area":1,"opening":[400,200,40],"recharge":[3,40]}],
 ["에슈르(마도)","활발","중열","딜러",["대슈르","마슈르"],"마법","ashur-magi",{"hit":[128,125,880],"reach":5,"steady":6,"extra":5},3,false,{"area":1,"opening":[400,300,25]}],
 ["에피카","활발","중열","딜러",[],"물리","epica",{"hit":[138,100,0],"reach":1,"steady":5,"extra":5},3,true,{"opening":[450,100,20],"hitSP":0,"invasionDelta":2,"invasionReason":"주변 공속 강화와 자기 강화 공격 전환","areaPoints":2}],
 ["우이","활발","중열","서포터",[],"마법","ui",{"recovery":[113,0,840],"reach":6,"steady":7,"extra":10},3,true,{"sp":1,"conditional":true,"heal":{"duration":8,"gearExempt":true},"opening":[420,180,36],"feed":{"target":"near","fraction":0.02,"duration":8}}],
 ["쥬비","활발","중열","딜러",[],"물리","jubee",{"hit":[74,80,80],"reach":1,"steady":4,"extra":1},2,false,{"opening":[290,0,20]}],
 ["카렌","활발","후열","서포터",[],"마법","carren",{"recovery":[55,0,480],"reach":2,"steady":6,"extra":0},1,false,{"heal":{},"opening":[350,0,28]}],
 ["칸나","활발","후열","딜러",[],"물리","canna",{"hit":[82,55,487],"reach":5,"steady":6,"extra":0},3,false,{"area":1,"opening":[510,0,20],"hitSP":2}],
 ["타이다","활발","후열","딜러",[],"물리","taida",{"hit":[68,55,115],"reach":1,"steady":5,"extra":0},1,false,{"opening":[400,0,20]}],
 ["티그","활발","전열","딜러",[],"물리","tig",{"hit":[101,50,320],"reach":5,"steady":5,"extra":2},3,false,{"area":1,"opening":[590,0,14],"recharge":[3,120],"hitSP":0,"invasionDelta":1,"invasionReason":"전방 왕복, 세 번째 공격마다 주변 타격"}],
 ["레비","우울","중열","딜러",[],"물리","levi",{"hit":[91,40,680],"reach":1,"steady":4,"extra":0},2,false,{"opening":[400,0,13]}],
 ["로네(시장)","우울","중열","딜러",["로장","시로네"],"물리","rohne-mayor",{"hit":[133,100,300],"reach":6,"steady":5,"extra":1},3,false,{"area":1,"opening":[400,200,40],"invasionReason":"드론이 도착한 뒤 중·후열에 물리 공격력 버프","formation":"physical"}],
 ["리스티","우울","후열","딜러",[],"물리","risty",{"hit":[133,65,405],"reach":6,"steady":5,"extra":2},3,false,{"area":1,"opening":[420,280,35],"invasionDelta":-2,"invasionReason":"체력 비율 최고 적 주변, 미처치 시 반복"}],
 ["리온","우울","전열","탱커",[],"물리","lion",{"stats":[2511,178,178],"lostHeal":40,"reduce":[20,15]},3,false,{"opening":[350,0,35],"areaPoints":2}],
 ["림","우울","전열","딜러",[],"물리","rim",{"hit":[86,55,336],"reach":6,"steady":7,"extra":4},3,false,{"area":1,"opening":[380,180,24]}],
 ["머피","우울","후열","딜러",[],"물리","murphy",{"hit":[null,100,450],"reach":5,"steady":6,"extra":4},3,false,{"area":1,"opening":[400,350,25],"formation":"backDealer"}],
 ["바리에","우울","후열","서포터",[],"마법","barie",{"effect":6,"reach":2,"steady":7,"extra":5},2,false,{"sp":1,"shield":[26,3,1,""],"opening":[220,110,40],"feed":{"target":"leader","flat":60,"duration":1}}],
 ["베루","우울","중열","딜러",[],"물리","veroo",{"hit":[66,50,138],"reach":1,"steady":5,"extra":0},1,false,{"opening":[400,0,21]}],
 ["블랑셰","우울","중열","딜러",[],"마법","blanchet",{"hit":[133,60,324],"reach":5,"steady":6,"extra":2},3,false,{"area":1,"opening":[330,0,30],"areaPoints":3}],
 ["샤샤","우울","중열","딜러",[],"마법","shasha",{"hit":[133,100,600],"reach":5,"steady":5,"extra":4},3,false,{"area":1,"opening":[400,0,25],"areaPoints":3}],
 ["스노키","우울","전열","탱커",[],"물리","snorky",{"stats":[2395,178,178],"roaming":true},3,false,{"shield":[34,6,1,"전열"],"opening":[360,210,30],"invasionReason":"세 번째 평타의 날아차기와 전열 공백","formation":"roaming"}],
 ["시온 더 다크불릿","우울","후열","딜러",["시다불","시온"],"물리","xxionx",{"hit":[155,175,1750],"reach":2,"steady":7,"extra":4},3,true,{"opening":[400,160,30],"areaPoints":2}],
 ["실피르","우울","중열","딜러",[],"물리","silphir",{"hit":[87,30,180],"reach":5,"steady":6,"extra":2},2,false,{"area":1,"opening":[400,240,24]}],
 // 첫 충전 뒤 드론의 회복까지 기다려야 하므로 침략 속도 가점만 낮춘다.
 ["아멜리아(R41)","우울","후열","서포터",["사멜리아"],"마법","amelia-r41",{"recovery":[113,12,0],"reach":5,"steady":8,"extra":6},3,false,{"conditional":true,"heal":{"frontMiss":"cast"},"opening":[300,200,30],"castPenalty":2,"hpProc":{"pct":10,"attacks":4,"seconds":6,"note":"네 번째 공격마다 체력 비율이 가장 낮은 한 명에게 6초간 매초 10%","credited":3}}],
 ["아사나","우울","전열","탱커",[],"물리","asana",{"stats":[2511,238,238],"barrier":[35,5]},3,false,{"opening":[400,350,25]}],
 ["에슈르","우울","후열","딜러",[],"마법","ashur",{"hit":[129,55,413],"reach":5,"steady":6,"extra":1},3,false,{"area":1,"opening":[350,200,14]}],
 ["오로라","우울","전열","탱커",["오로롱"],"마법","aurora",{"stats":[2743,248,258],"help":[16,10,3]},3,false,{"aid":"조건부","opening":[400,350,25],"guard":[32,10,"all"]}],
 ["오르","우울","후열","서포터",[],"마법","orr",{"effect":5,"reach":2,"steady":3,"extra":2},3,false,{"opening":[400,320,40]}],
 ["요미","우울","중열","딜러",[],"마법","yomi",{"hit":[143,60,990],"reach":5,"steady":5,"extra":9},3,true,{"invasionPick":true,"area":1,"opening":[400,250,25],"guard":[40,6,"enemyZone"]}],
 // 명함의 성장 가점은 1점까지. 탱커가 둘 이상이면 분산 대상의 불확실성으로 한 번만 감점한다.
 ["죠안","우울","전체열","서포터",["마이볼"],"물리","joanne",{"effect":8,"reach":5,"steady":7,"extra":6},3,true,{"growthCap":1,"multiTankPenalty":1,"conditional":true,"opening":[480,340,40],"guard":[11,10,"priority"],"laneEffects":[{"points":2,"twoDealers":2,"label":"피해 증가","note":"아군 전체 주는 피해 15% 증가"},{"points":3,"label":"SP 지원","note":"아군 전체 SP 12 회복","sp":1},{"points":2,"label":"범위 공격","note":"900% 범위 공격","area":1}],"feed":{"target":"all","lane":1,"every":3,"flat":12}}],
 ["쵸피","우울","중열","딜러",[],"물리","chopi",{"hit":[53,55,400],"reach":5,"steady":5,"extra":0},1,false,{"area":1,"opening":[290,0,15]}],
 ["코미","우울","전열","탱커",[],"물리","kommy",{"stats":[2338,166,179],"regen":[12,4],"immune":4},3,false,{"opening":[510,0,18]}],
 ["키디언","우울","전열","딜러",["아가용"],"물리","kidian",{"hit":[63,80,580],"reach":1,"steady":5,"extra":1},3,false,{"opening":[350,306,28]}],
 ["키샤","우울","중열","서포터",[],"마법","kishya",{"recovery":[123,22,0],"reach":5,"steady":7,"extra":8},3,false,{"heal":{"burst":4},"opening":[370,300,35],"sp":1,"feed":{"target":"leaderNear","flat":100,"duration":1}}],
 ["페스타","우울","전열","서포터",[],"물리","festa",{"effect":5,"reach":5,"steady":5,"extra":3},2,false,{"opening":[480,320,25]}],
 ["포셔","우울","후열","서포터",[],"마법","posher",{"effect":4,"reach":2,"steady":1,"extra":2},3,false,{"aid":"조건부","opening":[370,0,53]}],
 ["힐데","우울","중열","서포터",[],"마법","hilde",{"recovery":[91,0,498],"reach":5,"steady":8,"extra":4},3,false,{"heal":{"duration":6,"conditional":true},"opening":[400,0,41],"hpProc":{"pct":20,"attacks":3,"note":"세 번째 공격마다 체력 비율이 가장 낮은 한 명에게 20%"}}],
 ["비비(신성)","공명","중열","딜러",["신비"],"마법","vivi-divine",{"hit":[143,100,1600],"reach":6,"steady":8,"extra":9},3,true,{"invasionPick":true,"area":1,"opening":[400,300,25]}],
 // 첫 영역이 좁은 점은 reach에 유지하고 영역 내 공격력 부여의 강도를 높게 평가한다.
 ["우로스","공명","후열","서포터",["우로롱"],"물리","uros",{"effect":10,"reach":5,"steady":7,"extra":4},3,true,{"opening":[400,200,25]}],
 // 아르엘 / mediate1082/trickcal-guide @ 60f94d1. Lv.1 실측 전까지 기존 엘다인 탱커 5명의 항목별 중앙값 사용.
 // 별님 1명의 공속은 기본 지원에, 물공은 편성에만 반영한다. 저학년 재생은 자신에게만 적용.
 // 초반 침략에서는 미로와 동급으로 두고 별님이 물리 딜러일 때만 우이(기억) 수준으로 평가한다.
 ["아르엘","우울","전열","탱커",["Arel"],"물리","arel",{"stats":[2859,268,258],"regen":[2,15],"help":[60,6,1]},3,true,{"opening":[400,0,25],"hitSP":1,"formation":"star","provisional":true,"invasionDelta":-4,"invasionReason":"별님의 물리 공격력과 공격 속도를 높여 줘."}]
];
