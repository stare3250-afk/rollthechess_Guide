'use strict';
const traits=['순수','냉정','광기','활발','우울','공명'], lanes=['후열','중열','전열'];
// Invasion guide membership is displayed for reference only. Neither its rank
// nor the length of the overlap determines the party.
// mediate1082/trickcal-guide data/Recommend_Chara.csv @ 590da670783f905bec50e13f3842b923953a922c
const invasionGuide=["에르핀(왕도)","실비아","벨라","모모","우이","비비(신성)","네르(빡침)","아라그니아","아일라","스패럿","리뉴아","슈로","오로라","비비","스키아","요미","레비(졸업)","잉클","에슈르(마도)","미로"];
const invasionOrder=new Map(invasionGuide.map((name,i)=>[name,i+1]));
// Base skills, including normal/enhanced attacks. No Aside or high-grade effects.
// H: can cover healing when a support, h: supplementary healing only.
// A: multi-target dealer, S: ally shield, F/B: lane shield, C: emergency heal,
// M: general protection (not damage-type/range restricted), P: direct ally SP, T: taunt.
const baseSkills={
 "가비아":["돌려…줄…게…","S","체력 비율이 낮은 세 명에게 보호막을 씌워."],
 "나이아":["그게 씻은거야?","H","체력 비율이 가장 낮은 아군을 여러 번 회복해."],
 "다야":["다이아 피어스","","쓰라림을 걸어 적의 회복량을 낮춰."],
 "델리아":["델리아 화났어!","A","착지할 때 주변을 공격하고 발차기로 침묵을 걸어."],
 "라이카":["급속충전!","","전열 아군이 받는 마법 피해를 줄여."],
 "란":["아랑의 여유","A","칼바람으로 여러 적을 공격하고 표식을 남겨."],
 "로네":["어리바리 블랙옵스","M","자신과 체력 비율이 가장 낮은 아군이 받는 피해를 줄여."],
 "마고":["마고 마구 회복해","H","아군 전체의 체력을 매초 회복해."],
 "마요(멋짐)":["최강의 수집품임.","A","방패가 적 사이를 튕기고, 적이 하나면 같은 적을 다시 때려."],
 "뮤트":["웹트래핑","","적 하나가 남으면 표식 피해가 커져. 강화 공격의 SP 회복은 조건에 맞는 무작위 한 명에게 돌아가."],
 "비비":["소녀에게 오시려구요?","","자기 보호막으로 버티며 주변 적을 공격해."],
 "빅우드":["자연을 지키자","","자기 보호막으로 마법 피해를 흡수해."],
 "사리":["장난스런 웃음","","사거리 안에서 가장 먼 적에게 빠르게 접근해."],
 "셰럼":["위치 아카이브","M","커튼 안 아군의 받는 피해를 줄이고 회복 효과를 높여."],
 "스패럿":["오늘은 저 녀석이다!","H","자신과 아군 다섯 명의 체력을 매초 회복해."],
 "스피키":["펌킨 매직","P","공격력이 가장 높은 아군에게 SP를 채워 줘."],
 "아이리스":["브언개 프억포웅","","공격력이 가장 높은 적을 세 번 공격해."],
 "아일라":["휴가 중 잠적","Sh","전원에게 보호막을 씌워. 세 번째 공격마다 체력 비율이 낮은 두 명을 보조 회복해."],
 "알레트":["삽치기","","삽으로 적을 기절시켜 행동을 끊어."],
 "에르핀":["마력탄 폭주","A","마력탄 네 발로 무작위 위치의 적들을 함께 때려."],
 "에르핀(왕도)":["마력 난타","A","SP를 써서 범위 공격을 이어 가. 이 스킬로 적을 처치하면 SP를 돌려받아."],
 "오팔":["가십 드래곤","H","공격력이 가장 높은 아군 주변을 회복시키고 화력을 높여."],
 "이드(재활)":["뚜렷한 경계","H","폭발 자리에 남은 흔적으로 그 위의 아군을 회복해."],
 "캐시":["바삭 지짐이","A","최대 세 명을 연쇄 공격하고 받는 스킬 피해를 높여."],
 "캬롯":["탄산수액 발사","MP","범위 안 아군의 화력을 높이고 피해를 줄여. 네 번째 공격마다 주변의 SP를 채워."],
 "큐이":["오이 오일","H","체력 비율이 가장 낮은 아군을 집중 회복해."],
 "헤일리":["논 그라타","A","채찍으로 여러 적을 세 번 때리고 확률로 쓰라림을 걸어."],
 "그윈":["스노우포그","","안개 안의 적에게 지속 피해를 주고 적의 화력을 낮춰."],
 "니콜":["초천재의 연출","A","가운데 적 주변을 다섯 번 때리고 받는 피해를 늘려."],
 "디아나(왕년)":["찢는다","A","도끼로 여러 적을 내려찍고 지면에 균열을 남겨."],
 "레이지":["XG - 레이저","A","레이저로 여러 적에게 물리 피해를 줘."],
 "레테":["뉴럴 링크 스따트","","자신의 체력을 매초 회복하며 앞줄에서 버텨."],
 "리코타":["리코타 풀코스","H","체력이 위태로운 두 명을 회복하고 공격력 상위 두 명의 스킬을 강화해."],
 "멜루나":["올 때 멜루나~","h","멜론으로 입힌 피해에 비례해 아군 전체를 회복해. 저스펙에서는 보조 회복으로 봐."],
 "바롱":["뒷담까기 인형","","맨 뒤 적에게 뛰어들어 저주를 걸고 마법 방어력을 낮춰."],
 "베니(베니)":["허니밤","A","뒤쪽으로 던진 꿀이 튀면서 여러 적을 공격해."],
 "벨벳":["그냥 다 덤벼!","T","적의 기본 공격을 자신에게 유도하고 받는 물리 피해를 줄여."],
 "시저":["실이 보인다","h","적의 SP를 깎아. 강화 공격으로 가까운 전열 한 명만 보조 회복해."],
 "실라":["래피드 샷","","사거리 안에서 가장 먼 적을 연속으로 공격해."],
 "아라그니아":["마음속의 펄","H","체력이 80% 아래로 내려간 아군에게 구슬을 보내 회복해."],
 "아멜리아":["새틀라이트 전술폭격","","여러 적을 감전시켜 공격과 이동을 늦춰."],
 "아야":["싸락나비","A","나비가 오가며 부딪힌 적의 스킬 피해를 낮춰."],
 "아이시아":["신제품 시연","A","냉장고를 떨어뜨려 적 무리를 네 번 공격해."],
 "에스피":["헤롱헤롱 촛불","","공격력이 가장 높은 적을 침묵시켜 스킬을 막아."],
 "엘레나":["전술 드론 MK-2","A","전방을 공격해 감전을 걸어. 아멜리아와 함께면 감전이 길어져."],
 "우이(기억)":["행복 전파자","","저학년은 자신만 회복해. 고학년 ‘이젠 피하지 않아’로 8초간 광역 마법 피해를 줘. 어사이드의 재사용 시간 단축과 피해 2배는 제외했어."],
 "이드":["흐릿한 경계","S","자기 보호막을 얻고, 아군이 쓰러질 때 피해를 막고 보호막을 줘."],
 "잉클":["먹물 세례","A","여러 적에게 눈가림을 걸어 일반 공격을 빗나가게 해."],
 "제이드":["게르마늄 옥장판","A","비취옥을 모아 여러 적을 때리는 마법을 강화해."],
 "칸타":["탑스핀 블레이드","A","팽이가 최대 세 적과 충돌해. 마지막 타격이 가장 강해."],
 "코미(수영복)":["물놀이 좋은거 아니야?","H","기본 공격으로 전열을 돌보고 근처를 회복하며 앞뒤 아군의 스킬 피해를 높여."],
 "코페":["완벽한 추출","","커피로 자신의 마법 공격력을 높여."],
 "파트라":["민트머겅!","","중독으로 적에게 지속 피해를 주고 공격력을 낮춰."],
 "프리클":["따끔한 문지기","A","적 무리를 공격하면서 소환해 둔 촉수를 터뜨려."],
 "피코라":["한정 스티커","H","체력이 위태로운 세 명을 회복하고 받는 물리 피해를 줄여."],
 "네르":["세계수의 계시","","아군 전체가 주는 피해를 늘려."],
 "네티":["낙석 조심","S","모두에게 보호막을 씌워. 보호막이 남아 있는 동안 방어력도 올라가."],
 "다야(퓨어샤인)":["매지컬☆샤인","HS","중열을 보호막으로 지키고 자기 주변의 아군을 회복해."],
 "디아나":["자연 치유","H","지팡이로 아군 전체를 두 차례 회복해."],
 "로니":["진압용 소닉붐","A","공격력이 가장 높은 적과 그 주변을 한 번에 때려."],
 "롤렛":["갈채를 먹는 엔터테이너","A","사거리 안에서 가장 먼 적 주변에 마법 피해를 줘."],
 "리뉴아":["시공의 메아리","A","다섯 번 포격하며 적의 버프와 보호막을 걷어 내."],
 "리츠":["담금질","A","전열이 직접 공격을 받으면 자신이 더 단단해져. 집중이 끝날 때 주변 적을 때려."],
 "림(혼돈)":["혼돈에 이끌림","A","적진에 들어갔다 돌아오며 여러 적을 베어."],
 "마에스트로 2호":["로보틱 매트릭스","S","앞에서 공격을 받으며 아군 전체에 보호막을 제공해."],
 "마요":["수집의 법칙임.","","공격력이 가장 높은 적을 독침으로 중독시켜."],
 "메죵":["수리검 날아갑니다!","","수리검 세 개로 물리 피해를 줘."],
 "벨리타":["디멘션 오브 위치","A","에너지를 터뜨려 적 무리에게 마법 피해를 줘."],
 "셰이디":["불 좀 꺼줄래?","","가장 뒤의 적을 연속으로 때리고 SP를 줄여."],
 "스키아":["오래된 맹세","A","매듭이 따라다니며 주변을 공격해. 매듭을 교체할 때 주변 적에게 침묵을 걸어."],
 "시스트":["총알 배송","","남은 체력 비율이 가장 낮은 적을 노려. 처치하면 SP가 다시 차."],
 "실비아":["궁극의 유희","","자신을 회복하고 주변 적이 받는 피해를 늘려. 아군 SP 회복은 어사이드 2성이 필요해."],
 "아네트":["MVP 예측","h","피해량이 높은 아군을 강화해. 기본 공격과 강화 공격으로 한 명을 보조 회복해."],
 "앨리스":["아르카나","A","점괘에 따라 여러 적에게 감전, 화상 또는 기절을 걸어."],
 "유미미":["발싸! 아뵤~","","강화 화살로 사거리 안의 가장 먼 적을 노려."],
 "이프리트":["지글짝 보글짝","A","먼 적의 위치에 불길을 깔아 그 안의 적들에게 화상을 입혀."],
 "크레페(맛들림)":["제 4초식 : 청소시간","h","평타로 한 명을 회복해. 멸시 중에는 구역 안에서 입힌 피해에 비례해 회복하고 먼 적의 직접 피해를 줄여."],
 "클로에":["메리 고 라운드","","자기 보호막으로 버티면서 기본 공격을 강화해."],
 "티그(영웅)":["사슴류 베기","A","전방을 왕복하며 여러 적을 베어. 배치한 열에 따라 부가 효과가 달라져."],
 "폴랑":["요정 왕국에 경례","H","아군 전체를 회복하고 스킬 피해를 높여."],
 "피라":["수금 시간이다!","","파편에 맞은 적들이 받는 피해를 늘려."],
 "하이디":["잠입 취재 중!","","잠입 중 기본 공격이 강해지고 잠시 적의 표적에서 벗어나."],
 "헤일리(멀쩡)":["나아가는 결의","T","주변 적을 때리고 자신을 회복해. 네 번째 공격마다 적을 도발해."],
 "네르(빡침)":["성전 선포","AM","여러 적을 공격하고 휘장으로 아군의 일반 공격을 강화하며 피해를 나눠 받아."],
 "두두":["안아두…!","","달려들어 적의 SP를 깎아 스킬 사용을 늦춰."],
 "레비(졸업)":["패기 가득한 인재","","자신을 회복하고 주변 아군의 최대 체력을 높여. 강화 공격으로 주력 한 명에게 무적과 피해 증가를 줘."],
 "루드":["한 세트 더!","","소음으로 적의 화력을 낮추고 자기 체력을 회복해."],
 "루포":["루포류 신속베기","","맨 뒤 적에게 접근해 세 번 공격하고 쓰라림을 걸어."],
 "마리":["폭탄 배달 왔어용~","A","폭탄으로 여러 적에게 피해를 주고 화상을 남겨."],
 "마카샤":["언젠가 일어날 일","","무작위 적에게 24초 뒤 발동하는 시계를 걸어. 그 전에 잡으면 모든 적이 피해를 받아."],
 "모모":["두배로 안아준닷","A","분신이 무작위 적을 때리고, 사라질 때 주변 적에게 피해와 감전을 줘."],
 "미로":["이야기를 듣고 싶어","","뒤쪽 적 근처에 거울을 불러내. 거울이 깨지면 주변을 공격해."],
 "밍스":["캬오오~","A","외침으로 적 무리에게 물리 피해를 줘."],
 "바나":["호두까기 장인","B","자기 자신과 후열 아군에게만 보호막을 줘."],
 "버터":["버터 플라이!","","튕기는 탄환을 쏴. 학년이 오르면 타격 횟수가 늘어."],
 "베니":["생선 꿀~꺽!","","생선으로 자기 체력을 회복하며 공격을 이어 가."],
 "벨라":["경계선상의 유령","T","도발로 적의 기본 공격을 끌고 아군의 공격력과 최대 체력을 높여."],
 "셀리네":["온 마음을 다해","T","먼 적을 향해 하트를 날려 기절시키고 세 번째 공격마다 자신을 회복하며 도발해."],
 "셰이디(역전)":["차원의 틈","h","저학년은 호박을 뽑으면 회복해. 강화 공격은 체력이 75% 미만인 아군 중 무작위로 한 명을 회복해."],
 "슈로":["조율","Mh","검의 영역 안에서 아군을 보호해. 직접 피해를 세 번 받으면 강화 공격으로 전열 한 명과 자신을 회복해."],
 "슈팡":["무책임 배달부","H","왕복하면서 우편물을 흘린 곳 주변의 아군을 회복해."],
 "스피키(메이드)":["깨끗하면 할 일이 없어!","A","전방의 적들을 함께 때려. 날린 물건에 따라 추가 효과가 달라져."],
 "아르코":["정정당당 댄스배틀","A","여러 적을 네 번 공격하고 첫 타에 보호막을 하나 깨뜨려."],
 "에슈르(마도)":["빵타지아","A","가운데 적 주변을 공격하고 적이 받는 피해를 늘려."],
 "에피카":["극적인 연출","","주변 아군의 공격 속도를 높여 기본 공격을 더 자주 쓰게 해."],
 "우이":["개굴비","HP","주변 아군의 체력과 저학년 스킬에 쓰는 SP를 매초 채워."],
 "쥬비":["친구왔쮸비","","꿀벌이 남은 체력 비율이 가장 낮은 적을 노려."],
 "카렌":["당근 치유","H","남은 체력 비율이 가장 낮은 아군을 회복해."],
 "칸나":["큰 거 한 방","A","공격력이 가장 높은 적 주변을 포탄으로 함께 때려."],
 "타이다":["DX - 슈터","","강한 탄환 한 발로 적에게 물리 피해를 줘."],
 "티그":["소닉 블레이드","A","앞으로 파고들어 여러 적을 공격한 뒤 제자리로 돌아와."],
 "레비":["님블 컷","","한 적을 세 번 베어. 마지막 공격이 특히 강해."],
 "로네(시장)":["돈까스 시장, 로네!","A","중·후열의 물리 공격력을 높이고 여러 적을 네 번 공격해."],
 "리스티":["테크노맨시","A","남은 체력 비율이 가장 높은 적 주변을 공격해. 처치하지 못하면 다시 노려."],
 "리온":["유죄 선언","","전방 적이 자신에게 주는 피해를 줄이고 자기 체력을 회복해."],
 "림":["스크래치 사이드","A","자기 체력을 회복하고 참격으로 여러 적에게 쓰라림을 걸어."],
 "머피":["구역 정비","A","전방으로 뛰어들어 주변 적에게 물리 피해를 줘."],
 "바리에":["책을 정리해주세요오","SP","공격력이 가장 높은 아군 한 명에게 보호막과 SP를 줘."],
 "베루":["도끼 날아가요~","","도끼 세 개로 물리 피해를 줘."],
 "블랑셰":["싱크로즈","A","아직 맞지 않은 적을 우선해 공격이 튕겨 나가."],
 "샤샤":["텀블러 투척!","A","물살로 최대 세 명을 반복 공격하고 일반 공격 피해를 낮춰."],
 "스노키":["불법 두유","F","전열에 보호막을 씌워. 끝날 때 주변 적이 받는 물리 피해를 늘려."],
 "시온 더 다크불릿":["마.탄.의.사.수","","사거리 안에서 가장 먼 적에게 물리 공격을 집중해. 마탄이 많을수록 더 많이 때려."],
 "실피르":["창공의 지배자","A","여러 적을 같이 때리고 SP를 줄여."],
 "아멜리아(R41)":["엘렌-A 오버차지","HS","드론 주변을 회복하고 넘친 회복량 일부를 보호막으로 바꿔."],
 "아사나":["마력 분출","","자기 보호막으로 버티고 세 번째 발사마다 적을 기절시켜."],
 "에슈르":["빵템피드","A","공격력이 가장 높은 적 주변을 빵으로 공격해."],
 "오로라":["은은한 빛무늬","MC","아군이 받는 피해를 줄이고, 체력이 25% 이하가 되면 한 번 회복시켜."],
 "오르":["강제 기상 장치","","강한 적에게 드론을 붙여 소음으로 화력을 낮춰."],
 "요미":["달바라기","AM","영역 안의 적에게 지속 피해를 주고 화력을 낮춰. 아군이 받는 피해도 줄여."],
 "죠안":["교리를 행하고","M","최대 체력이나 공격력이 높은 아군을 강화하고 받는 피해를 줄여."],
 "쵸피":["퍄오오~","A","외침으로 여러 적을 한 번에 공격해."],
 "코미":["푹신푹신 타임","","잠들어 자기 체력을 회복하고 잠든 동안 약화 효과를 막아."],
 "키디언":["아웃사이드 커터","","적에게 달려들어 공격해. 장착한 아티팩트가 많으면 타격 횟수가 늘어."],
 "키샤":["궁극의 멜로디","H","주변 아군이 주는 피해를 늘리고 체력을 네 번 회복해."],
 "페스타":["락 앤 피스!","","범위 안 적의 유리한 효과를 지우고 소음으로 공격을 약화해."],
 "포셔":["무슨 포션 줄까?","","물약이 무작위라 초록색일 때만 회복해. 주 힐러로 세지 않아."],
 "힐데":["피톤치드 파동","H","주변 아군을 회복하고 체력이 80% 미만인 두 명에게 지속 회복을 더해."],
 "비비(신성)":["작은 뜻이 빛이 되어","A","주변 아군의 공격력을 높이고 적 무리에게 마법 피해를 네 번 줘."],
 "우로스":["순환","","영역 안에서 공격력이 가장 높은 아군을 기준으로 다른 아군의 공격력을 올려."]
};
// Invasion role review, 2026-12-28. Skill Lv.1, no Asides. See the linked source CSVs in #how.
// Only reliable early allied sustain or proactive shields are ranked. No self-only scores.
// Healing: coverage (3), scaling independent of equipment (3), continued healing (2).
const healProfiles={
 "아라그니아":[3,3,2,"체력 80% 미만에게 구슬 6개가 각각 대상 최대 HP의 20%를 회복해. 평타 두 번마다 한 명에게 20%를 더 채워."],
 "스패럿":[3,3,2,"자신과 아군 5명에게 8초 동안 매초 대상 최대 HP의 3%를 채워. 시작 SP는 0이야."],
 "디아나":[3,3,1,"전원에게 먼저 최대 HP의 10%, 이어서 공격력의 1082%를 회복해. 두 번 모두 위치 제한이 없어."],
 "아멜리아(R41)":[2,3,2,"드론 주변에 대상 최대 HP의 12%를 회복해. 네 번째 공격마다 가장 다친 한 명에게 6초 동안 매초 10%를 채워."],
 "키샤":[2,3,2,"주변을 4회에 걸쳐 대상 최대 HP의 총 22%만큼 회복해. 화력 버프도 함께 줘."],
 "다야(퓨어샤인)":[2,3,2,"영역 안에서 6초간 매초 최대 HP의 7.5%를 채워. 네 번째 공격마다 주변에 30% 회복도 있어."],
 "우이":[2,2,2,"주변에 8초간 매초 공격력의 140%만큼 체력과 최대 SP의 2%를 채워. SP 공급은 회복 점수와 별도로 반영해."],
 "힐데":[2,2,2,"주변에 공격력의 498%를 즉시 회복해. 체력이 80% 미만인 두 명에게 6초간 지속 회복도 줘."],
 "오팔":[2,2,2,"공격력 1위 주변과 자신에게 10초간 매초 공격력의 360%를 회복해. 떨어진 탱커는 빠질 수 있어."],
 "코미(수영복)":[2,2,2,"전열 한 명에게 기본 공격으로 공격력의 120%를 회복해. 저학년은 근처 아군을 회복하고 4인 특제 주스는 제외했어."],
 "슈팡":[2,2,2,"왕복 경로에서 공격력의 557%씩 4번 회복해. 두 번째 공격마다 체력이 낮은 한 명에게 최대 HP의 25%도 채워."],
 "폴랑":[3,2,2,"전원에게 공격력의 805%를 회복해. 세 번째 공격마다 다친 한 명에게 6초간 지속 회복도 줘."],
 "피코라":[2,2,1,"체력 비율이 낮은 3명에게 공격력의 700%를 회복하고 물리 피해를 줄여."],
 "마고":[3,2,2,"전원에게 8초간 매초 공격력의 146%를 회복해. 첫 발동 전에 전열이 버틸 수 있어야 해."],
 "나이아":[1,2,2,"한 명을 20회에 걸쳐 공격력의 총 4480%만큼 회복하고 기절을 풀어. 피해가 한 명에게 몰릴 때 써."],
 "큐이":[1,2,1,"체력 비율이 가장 낮은 한 명에게 공격력의 510%를 회복해. 시작 SP가 0이고 광역 회복은 없어."],
 "카렌":[1,2,1,"체력 비율이 가장 낮은 한 명에게 공격력의 480%를 회복해. 여러 명이 함께 맞으면 부족해."]
};
// Shields: HP %, seconds, coverage (3), required allied lane.
const shieldProfiles={
 "아일라":[45,8,3,"","전원에게 최대 HP의 45% 보호막을 8초간 줘. 보호막이 끝나면 정령이 적의 화력을 낮춰."],
 "네티":[45,10,3,"","전원에게 최대 HP의 45% 보호막을 10초간 줘. 보호막이 남은 동안 방어력도 22% 올라."],
 "마에스트로 2호":[36,6,3,"","전원에게 최대 HP의 36% 보호막을 6초간 줘. 시작 SP가 높아서 첫 공격에 대응하기 좋아."],
 "가비아":[47,6,2,"","체력 비율이 낮은 3명에게 최대 HP의 47% 보호막을 6초간 줘. 체력이 낮을수록 먼저 보호해."],
 "스노키":[34,6,1,"전열","전열에 최대 HP의 34% 보호막을 6초간 줘. 자신 외에 전열이 필요해. 전원 보호막은 어사이드 효과야."],
 "다야(퓨어샤인)":[32,6,1,"중열","중열에 최대 HP의 32% 보호막을 6초간 줘. 중열 딜러 옆에서 써."],
 "바리에":[26,3,1,"","공격력이 가장 높은 한 명에게 최대 HP의 26% 보호막을 3초간 주고 SP를 60 채워."],
 "바나":[18,5,1,"후열","자신과 후열에 최대 HP의 18% 보호막을 5초간 줘. 다른 후열이 있을 때만 아군 보호로 봐."]
};
const extraHealing={
 "크레페(맛들림)":"평타는 한 명에게 최대 HP의 2%를 회복해. 멸시 중 구역 회복은 입힌 피해의 100%라 적 방어력에 따라 달라져. 고학년 구역 회복은 별도야.",
 "아일라":"세 번째 공격마다 체력이 낮은 두 명에게 최대 HP의 10%를 채워. 주 역할은 전원 보호막이야.",
 "슈로":"직접 피해를 세 번 받아야 전열 한 명을 최대 HP의 24%만큼 회복해. 중후열을 맡기긴 어려워.",
 "아네트":"두 번째 평타로 한 명의 최대 HP 5%를 회복해. 강화 공격도 한 명에게 집중돼. 주 역할은 화력 지원이야.",
 "멜루나":"아군 전체를 회복하지만 회복량이 입힌 피해의 300%야. 공격력이 낮거나 적 방어력이 높으면 불안정해.",
 "셰이디(역전)":"저학년 회복은 호박일 때만 가능해. 강화 공격도 체력 75% 미만의 아군 중 무작위 한 명을 골라.",
 "시저":"강화 공격으로 가장 가까운 전열 한 명의 최대 HP 7.5%를 회복해. 후방을 살리기 어려워.",
 "포셔":"무작위 물약 중 초록색을 뽑아야 회복해. 필요한 순간에 회복을 보장할 수 없어.",
 "리코타":"다친 두 명에게 3초간 회복을 줘. 전열 탱커로 편성하고 별도 힐러를 둬.",
 "이드(재활)":"파동에 닿거나 바닥에 남은 흔적 위에 서야 해. 탱커로 세고 보조 회복만 인정해.",
 "오로라":"체력이 25% 이하일 때 기운을 소모해 최대 HP의 25%를 채워. 한 번 발동하면 다시 걸어야 해.",
 "벨라":"고학년 스킬을 써야 아군 회복을 도울 수 있어. 첫 전투부터 맡길 주 힐러로 세지 않아.",
 "베니(베니)":"고학년 스킬을 써야 아군 회복을 도울 수 있어. 첫 전투부터 맡길 주 힐러로 세지 않아.",
 "아사나":"고학년 스킬을 써야 아군 회복을 도울 수 있어. 첫 전투부터 맡길 주 힐러로 세지 않아.",
 "오르":"고학년 스킬을 써야 아군 회복을 도울 수 있어. 첫 전투부터 맡길 주 힐러로 세지 않아.",
 "죠안":"고학년 스킬을 써야 아군 회복을 도울 수 있어. 첫 전투부터 맡길 주 힐러로 세지 않아."
};
const extraShields={
 "이드":"아군이 쓰러질 피해를 받아야 피해를 무효화하고 6초간 27% 보호막을 줘. 자신에게 주는 48%는 별도야.",
 "아멜리아(R41)":"HP를 전부 채우고 남는 회복량의 20%만 보호막으로 바뀌어. 이미 큰 피해를 받았다면 생기지 않을 수 있어.",
 "오팔":"아군 보호막은 고학년 스킬로 제공해. 전투 초반부터 필요한 보호막 순위에서는 제외했어.",
 "실비아":"아군 보호막은 고학년 스킬로 제공해. 전투 초반부터 필요한 보호막 순위에서는 제외했어.",
 "우이":"아군 보호막은 고학년 스킬로 제공해. 전투 초반부터 필요한 보호막 순위에서는 제외했어.",
 "죠안":"아군 보호막은 고학년 스킬로 제공해. 전투 초반부터 필요한 보호막 순위에서는 제외했어."
};
// SP numbers are for the first low skill. This baseline omits hits, external SP and cast time.
const openingSP={
 "가비아":[400,300,24],
 "나이아":[240,0,42],
 "마고":[400,0,22],
 "스패럿":[300,0,35],
 "아일라":[350,250,25],
 "오팔":[360,90,30],
 "큐이":[400,0,32],
 "아라그니아":[300,250,35],
 "코미(수영복)":[420,240,30],
 "피코라":[300,120,30],
 "네티":[300,150,25],
 "다야(퓨어샤인)":[300,0,25],
 "디아나":[400,160,40],
 "마에스트로 2호":[400,360,20],
 "폴랑":[420,0,35],
 "바나":[450,0,30],
 "슈팡":[300,0,24],
 "우이":[420,180,36],
 "카렌":[350,0,28],
 "바리에":[220,110,40],
 "스노키":[360,210,30],
 "아멜리아(R41)":[300,200,30],
 "키샤":[370,300,35],
 "힐데":[400,0,41]
};
function supportRating(name,type){
 const heal=type==='heal',row=(heal?healProfiles:shieldProfiles)[name];
 if(!row)return null;
 const [max,start,tick]=openingSP[name];
 const ticks=Math.ceil((max-start)/tick),speed=ticks<=5?2:ticks<=10?1:0;
 const [pct,seconds,coverage,lane]=row;
 const parts=heal?[...row.slice(0,3),speed]:
   [coverage,pct>=40?3:pct>=30?2:1,seconds>=8?2:seconds>=5?1:0,speed];
 return {parts,score:parts.reduce((a,b)=>a+b,0),ticks,note:row.at(-1),lane:heal?'':lane};
}
const pool=rows.map(([name,trait,lane,baseRole,aliases,attack,file,fit,,,use],id)=>{
 // Role in the builder: Memory Ui deals damage through her high skill.
 // Her self heal and buff to healing received never supply an ally heal.
 const role=name==='우이(기억)'?'딜러':baseRole;
 const recovery=supportRating(name,'heal'),barrier=supportRating(name,'shield');
 const aid=extraHealing[name],conditional=extraShields[name];
 const [skill,flags,note]=baseSkills[name];
 const tank=+(role==='탱커'),deal=+(role==='딜러');
 return {id,name,fit,use,guide:invasionOrder.get(name)||0,short:name==='시온 더 다크불릿'?'시온':name,trait,c:traits.indexOf(trait),lane,l:lanes.indexOf(lane),role,aliases,attack,file,
  skill,note,flags,tank,deal,baseRole,aid,conditional,recovery,barrier,
  heal:+!!(recovery||flags.includes('H')),healer:+!!recovery,shield:+!!(barrier||flags.includes('S')),phys:+(deal&&attack==='물리'),
  area:+(deal&&flags.includes('A')),mit:+flags.includes('M'),sp:+flags.includes('P'),taunt:+flags.includes('T'),rescue:+flags.includes('C')};
});
const royalId=pool.find(p=>p.name==='에르핀(왕도)').id;
const lively=traits.indexOf('활발'),pure=traits.indexOf('순수'),resonance=traits.indexOf('공명');
// A class label, self heal, or conditional recovery cannot satisfy the healer requirement.
const essentials=[['deal','딜러'],['tank','탱커'],['healer','힐러']];
function missingRoles(ids){
 return essentials.filter(([key])=>!ids.some(id=>pool[id][key])).map(([,name])=>name);
}
function patternOf(counts){
 const shape=counts.filter(Boolean).sort((a,b)=>b-a).join('+');
 return ['4+2','2+2+2','6'].includes(shape)?shape:'';
}
function royalFormation(counts){
 return +(counts[lively]===4&&counts[pure]===2);
}
// Fit bands must stay contiguous for the prefix bounds below. Stable IDs break ties.
const fitFirst=(a,b)=>pool[a].fit-pool[b].fit||+(b===royalId)-+(a===royalId)||a-b;
// A stored set can predate ownership of Royal Erpin. Preserve requested stars
// in storage, but reserve her slot first and suspend only conflicting stars.
function requiredPicks(selected,locked){
 const owned=new Set(selected),active=new Set();
 if(owned.has(royalId))active.add(royalId);
 for(const id of locked){
  if(!owned.has(id)||!pool[id]||active.has(id))continue;
  if(active.size<6&&capacity([...active,id])===active.size+1)active.add(id);
 }
 return active;
}
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\s.()·_-]/g,'');
const byName=new Map(pool.flatMap(p=>[p.name,...p.aliases].map(s=>[norm(s),p.id])));
function parseNames(text){
 const found=new Set(),unknown=new Set();
 for(const chunk of text.split(/[,，;\n\r/、|·]+/u)){
  const words=chunk.trim().split(/\s+/).filter(Boolean);
  for(let i=0;i<words.length;){
   let n=Math.min(4,words.length-i),key;
   while(n){key=byName.get(norm(words.slice(i,i+n).join('')));if(key!==undefined)break;n--}
   if(!n){unknown.add(words[i++]);continue}
   found.add(key);i+=n;
  }
 }
 return {found:[...found],unknown:[...unknown]};
}
const points=[0,0,20,20,55,55,100];
const memo=new Map();
function harmony(a,royal=false){
 const k=(royal?'royal':'')+a.join('');if(memo.has(k))return memo.get(k);
 let best={value:-1};
 function set(c,w){
  if(w.length<a[5]){for(let i=w.at(-1)??0;i<5;i++){c[i]++;set(c,[...w,i]);c[i]--}return}
  const value=c.reduce((s,n)=>s+points[n],0);
  // For equal bonuses, assign resonance to the preferred formation.
  if(value>best.value||(royal&&value===best.value&&royalFormation(c)>royalFormation(best.counts)))best={value,counts:c.slice(),assign:w};
 }
 set(a.slice(0,5),[]);
 // Every accepted six has a bonus of 60, 75 or 100, above any broken split (at most 55).
 // Check the actual counts rather than assuming that a given bonus is valid.
 best.pattern=patternOf(best.counts);
 memo.set(k,best);return best;
}
// Keep flexible characters on an open row. They count towards the six, not a separate fourth row.
function place(ids){
 const cols=[0,0,0],positions=ids.map(id=>pool[id].l);
 for(const l of positions)if(l>=0)cols[l]++;
 for(let k=0;k<ids.length;k++)if(positions[k]<0){
  const l=cols.indexOf(Math.min(...cols));positions[k]=l;cols[l]++;
 }
 return {cols,positions};
}
function shieldValue(p,cols){
 if(!p.barrier)return 0;
 const lane=p.barrier.lane;
 if(lane&&cols[lanes.indexOf(lane)]<2)return 0;
 return p.barrier.score;
}
function effectiveShield(id,cols){return shieldValue(pool[id],cols)>0}
// Every row is compared in order. Same fields drive the on-screen explanations.
// Hard requirements come before all preferences, even for a fully pinned team.
function eligible(t){
 return t.ids.length===6&&new Set(t.ids).size===6&&t.cols.every(n=>n<=3)
  &&t.deal>=1&&t.tank>=1&&t.healer>=1&&!!t.synergy.pattern;
}
const rules=[
 ['왕르핀과 활발 4명',t=>t.royalFormation],
 ['딜러 두 명 이상',t=>+(t.deal>=2)],
 ['다수 공격 딜러',t=>+(t.area>0)],
 ['기본 구성',t=>+(t.tank===1&&t.deal>=2&&t.deal<=3)],
 ['힐러 한 명',t=>+(t.healer===1)],
 ['회복 안정성',t=>+(t.healScore>=7)],
 ['바로 쓸 수 있는 사도',t=>t.ready],
 ['침략 우선',t=>t.core],
 ['후순위 최소화',t=>t.usable],
 ['성격 효과',t=>t.synergy.value],
 ['역할 보완',t=>+(t.mit>0)+ +(t.sp>0)+ +(t.phys>0&&t.phys<t.deal)+ +(t.taunt>0)+ +(t.shield>0)],
 ['힐러 점수',t=>t.healScore],
 ['아군 보호막 점수',t=>t.shieldScore]
];
const ranking=t=>rules.map(([,fn])=>fn(t));
function difference(a,b){return a.rank.findIndex((v,i)=>v!==b.rank[i])}
function compare(a,b){
 const i=difference(a,b);
 return i<0?0:b.rank[i]-a.rank[i];
}
function evaluate(ids){
 const {cols,positions}=place(ids);
 const t={ids,cols,positions,healScore:0,shieldScore:0,ready:0,core:0,usable:0,guideCount:0,tank:0,deal:0,heal:0,healer:0,shield:0,rescue:0,phys:0,area:0,mit:0,sp:0,taunt:0};
 const counts=[0,0,0,0,0,0];
 for(const id of ids){
  const p=pool[id];counts[p.c]++;
  t.healScore=Math.max(t.healScore,p.recovery?.score||0);
  t.shieldScore=Math.max(t.shieldScore,shieldValue(p,cols));
  t.ready+=+(p.fit<=2);t.core+=+(p.fit===1);t.usable+=+(p.fit<=3);
  t.guideCount+=+(p.guide>0);t.tank+=p.tank;t.deal+=p.deal;t.heal+=p.heal;t.healer+=p.healer;t.shield+=+effectiveShield(id,cols);t.rescue+=p.rescue;
  t.phys+=p.phys;t.area+=p.area;t.mit+=p.mit;t.sp+=p.sp;t.taunt+=p.taunt;
 }
 const royal=ids.includes(royalId);
 t.synergy=harmony(counts,royal);
 t.royalFormation=royal?royalFormation(t.synergy.counts):0;
 t.rank=ranking(t);return t;
}
function capacity(ids){
 const fixed=[0,0,0];let flex=0;
 for(const id of ids){const l=pool[id].l;if(l<0)flex++;else fixed[l]++}
 return Math.min(6,flex+fixed.reduce((sum,n)=>sum+Math.min(n,3),0));
}
// Exact search, with optimistic bounds. The suffix may supply any of its
// capabilities, and every free slot may take the most favorable trait.
// A prefix is discarded only if even that cannot improve the incumbent.
function recommend(selected,locked){
 const ids=Array.from(selected).filter(i=>pool[i]).sort(fitFirst);
 const pins=requiredPicks(ids,locked);
 const hold=[...pins],rest=ids.filter(i=>!pins.has(i));
 if(hold.length>6||capacity(hold)<hold.length||capacity(ids)<6||new Set(ids).size!==ids.length)return null;
 if(missingRoles(ids).length||missingRoles(hold).length>6-hold.length)return null;
 if(hold.length===6){const t=evaluate(hold);return eligible(t)?t:null;}
 const lookup=pool.map(p=>p.tank|p.deal<<1|p.healer<<2|p.area<<4|p.mit<<5|p.sp<<6|p.taunt<<7|p.phys<<8|(p.deal&&!p.phys)<<9|+(!!p.barrier)<<10);
 const royal=pins.has(royalId);
 // Upper bound for the remaining slots. Treat available resonance as flexible,
 // but respect the number of lively and pure members still on the bench.
 const available=Array(rest.length+1);available[rest.length]=[0,0,0];
 for(let j=rest.length-1;j>=0;j--){
  const c=pool[rest[j]].c, [l,p,r]=available[j+1];
  available[j]=[l+ +(c===lively),p+ +(c===pure),r+ +(c===resonance)];
 }
 function formationBound(start,slots){
  if(!royal)return 0;
  const [l,p,r]=available[start],wild=counts[resonance];
  const needL=Math.max(0,4-counts[lively]),needP=Math.max(0,2-counts[pure]);
  if(needL>wild+Math.min(slots,l+r)||needP>wild+Math.min(slots,p+r))return 0;
  const shortfall=Math.max(0,needL-l)+Math.max(0,needP-p);
  return +(needL+needP<=wild+slots&&shortfall<=wild+r);
 }
 // Maximum count of each fit band in a sorted suffix, before formation constraints.
 const limits=[0,1,2,3].map(level=>rest.filter(id=>pool[id].fit<=level).length);
 const picked=[0,0,0,0,0];
 const bestHeal=new Uint8Array(rest.length+1),bestShield=new Uint8Array(rest.length+1);
 for(let i=rest.length-1;i>=0;i--){
  const p=pool[rest[i]];
  bestHeal[i]=Math.max(bestHeal[i+1],p.recovery?.score||0);
  bestShield[i]=Math.max(bestShield[i+1],p.barrier?.score||0);
 }
 const topHeal=[0],topShield=[0];
 const tail=[0];tail[rest.length]=0;
 for(let i=rest.length-1;i>=0;i--)tail[i]=tail[i+1]|lookup[rest[i]];
 const same=traits.slice(0,5).map((_,c)=>{
  const suffix=[];suffix[rest.length]=0;
  for(let i=rest.length-1;i>=0;i--){
   const id=rest[i];suffix[i]=suffix[i+1]|([c,5].includes(pool[id].c)?lookup[id]:0);
  }
  return suffix;
 });
 const counts=[0,0,0,0,0,0],fixed=[0,0,0],path=[];
 let best=null,flags=0,tanks=0,deals=0,heals=0;
 function push(id){
  const p=pool[id];path.push(id);counts[p.c]++;if(p.l>=0)fixed[p.l]++;
  topHeal[path.length]=Math.max(topHeal[path.length-1],p.recovery?.score||0);
  topShield[path.length]=Math.max(topShield[path.length-1],p.barrier?.score||0);
  picked[p.fit]++;tanks+=p.tank;deals+=p.deal;heals+=p.healer;flags|=lookup[id];
 }
 function pop(old){
  const p=pool[path.pop()];counts[p.c]--;if(p.l>=0)fixed[p.l]--;
  picked[p.fit]--;tanks-=p.tank;deals-=p.deal;heals-=p.healer;flags=old;
 }
 function possible(start,slots){
  const mask=flags|tail[start],v=best.rank;
  const pref=formationBound(start,slots);
  if(pref!==v[0])return pref>v[0];
  const enough=+(deals+slots>=2);
  if(enough!==v[1])return enough>v[1];
  const area=+(!!(mask&16));if(area!==v[2])return area>v[2];
  const balance=+(tanks<=1&&tanks+slots>=1&&deals<=3&&enough);
  if(balance!==v[3])return balance>v[3];
  // Duplicate healers cannot be removed from a prefix.
  const single=+(heals<=1);
  if(single!==v[4])return single>v[4];
  // If a single healer ties the incumbent, adding a second healer cannot improve this branch.
  const maxH=Math.max(topHeal[path.length],slots&&!(single&&heals)?bestHeal[start]:0);
  const reliable=+(maxH>=7);
  if(reliable!==v[5])return reliable>v[5];
  const ready=picked[1]+picked[2]+Math.min(slots,Math.max(0,limits[2]-start));
  if(ready!==v[6])return ready>v[6];
  const core=picked[1]+Math.min(slots,Math.max(0,limits[1]-start));
  if(core!==v[7])return core>v[7];
  const usable=picked[1]+picked[2]+picked[3]+Math.min(slots,Math.max(0,limits[3]-start));
  if(usable!==v[8])return usable>v[8];
  counts[5]+=slots;const bound=harmony(counts).value;counts[5]-=slots;
  if(bound!==v[9])return bound>v[9];
  // Once the best possible trait bonus requires a single trait, other
  // traits cannot supply an extra benefit without losing that bonus.
  const first=counts.findIndex((n,i)=>i<5&&n>0);
  const m=slots===0?flags:bound===100&&first!==-1?flags|same[first][start]:mask;
  const extra=+(!!(m&32))+ +(!!(m&64))+ +(!!(m&128))+ +((m&768)===768)+ +(!!(m&1024));
  if(extra!==v[10])return extra>v[10];
  if(maxH!==v[11])return maxH>v[11];
  return Math.max(topShield[path.length],slots?bestShield[start]:0)>v[12];
 }
 function visit(start){
  const slots=6-path.length;
  // Missing distinct roles and unpaired traits each require a remaining slot.
  if(((flags|tail[start])&7)!==7||+(!tanks)+ +(!deals)+ +(!heals)>slots)return;
  let odd=0;
  for(let i=0;i<resonance;i++)odd+=counts[i]%2;
  if(odd>slots+counts[resonance])return;
  if(best&&!possible(start,slots))return;
  if(!slots){
   const test=evaluate(path.slice());
   if(eligible(test)&&(!best||compare(test,best)<0))best=test;
   return;
  }
  const old=flags;
  for(let k=start;k<=rest.length-slots;k++){
   const id=rest[k],l=pool[id].l;if(l>=0&&fixed[l]>=3)continue;
   push(id);visit(k+1);pop(old);
  }
 }
 hold.forEach(push);visit(0);return best;
}
// A swap must still be a complete party after reassigning resonance.
function changes(team,selected,locked){
 const pins=requiredPicks(selected,locked),candidates=[];
 for(const add of [...selected].sort(fitFirst)){
  if(team.ids.includes(add))continue;
  for(const out of team.ids){
   if(pins.has(out))continue;
   const test=evaluate(team.ids.map(id=>id===out?add:id));
   if(!eligible(test))continue;
   candidates.push({add,out,test});
  }
 }
 return candidates.sort((a,b)=>compare(a.test,b.test)||
  +(pool[b.out].role===pool[b.add].role)- +(pool[a.out].role===pool[a.add].role));
}

// Diagnose a failed roster without ever treating an unowned apostle as a selection.
function gapsFor(selected,locked){
 const ids=[...selected],missing=missingRoles(ids),need=6-capacity(ids);
 const pins=requiredPicks(ids,locked),manual=[...pins].filter(id=>id!==royalId);
 const result={missing,need,release:[],suggestions:[],blocked:false};
 if(!need&&!missing.length&&manual.length){
  for(const id of manual){
   const trial=new Set(locked);trial.delete(id);
   if(recommend(ids,trial)){result.release=[id];return result}
  }
  const free=recommend(ids,new Set());
  if(free){
   result.release=[...locked].filter(id=>!free.ids.includes(id));
   return result;
  }
 }
 const remaining=6-pins.size;
 const counts=[0,0,0,0,0,0];
 for(const id of pins)counts[pool[id].c]++;
 result.blocked=missingRoles([...pins]).length>remaining||
  counts.slice(0,5).filter(n=>n%2).length>remaining+counts[resonance];
 if(result.blocked||need>1||missing.length>1||!remaining)return result;
 const owned=new Set(ids);
 const needHealer=missing.includes('힐러');
 const choices=pool.map(p=>p.id).filter(i=>!owned.has(i)).sort((a,b)=>{
  if(!needHealer)return fitFirst(a,b);
  return (pool[b].recovery?.score||0)-(pool[a].recovery?.score||0)||fitFirst(a,b);
 });
 for(const id of choices){
  const extended=ids.concat(id);
  if(capacity(extended)<6||missingRoles(extended).length)continue;
  const trial=new Set([...locked,id]);
  const team=recommend(extended,trial);
  if(!team||!team.ids.includes(id)||![...pins].every(i=>team.ids.includes(i)))continue;
  result.suggestions.push({id,pattern:team.synergy.pattern});
  if(result.suggestions.length===3)break;
 }
 return result;
}
