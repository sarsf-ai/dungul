/* 언어 (한국어 · English). 게임 코드는 한국어로만 쓰고, 화면에 글이 놓이는 순간 여기의 짝으로 바꾼다.
   글 조각마다 원래 한국어를 기억해 두므로 언제든 다시 바꿀 수 있다. 짝이 없는 글은 한국어 그대로 남고 LANG.miss 에 적힌다 */
const EN = {
  // 첫 화면 · 설정
  '불 러 오 는 중 …': 'L O A D I N G …', '클 릭 하 여 시 작': 'C L I C K   T O   S T A R T', '터 치 하 여 시 작': 'T A P   T O   S T A R T', '이야기': 'Story', '연옥': 'Purgatory', '소리 켜기 권장 · 마우스 왼쪽 버튼 + 스페이스바': 'Play with sound on · Left Mouse + Space', '가로 모드 · 소리 켜기 권장': 'Landscape · Play with sound on', '폰을 가로로': 'Please turn', '돌려 주세요': 'your phone sideways', '누르기': 'HOLD',
  '설정': 'Settings', '계속하기': 'Resume', '언어': 'Language', '화면': 'Display', '전체화면': 'Fullscreen', '창모드': 'Windowed', '화질': 'Quality', '높음': 'High', '보통': 'Medium', '낮음': 'Low', '임팩트 프레임': 'Impact FX', '켜기': 'On', '끄기': 'Off', '전체 소리': 'Volume', '음악': 'Music', '마우스 속도': 'Mouse speed', '처음부터 시작': 'Start over', '설정집': 'The Book', '만든 사람들': 'Credits', '나가기': 'Quit', '돌아가기': 'Back', '◀ 이전': '◀ Previous', '덮는다': 'Close', '다음 ▶': 'Next ▶', '메인 화면으로': 'Main menu', '코인·진행이 지워집니다 — 한 번 더 누르면 시작': 'Coins and progress will be erased — press again',
  '3D 모델 — CC BY 4.0 (creativecommons.org/licenses/by/4.0) · 게임에 맞게 수정해 사용': '3D models — CC BY 4.0 (creativecommons.org/licenses/by/4.0) · modified for this game', '그 밖의 모델 — CC0': 'Other models — CC0', '소리 — Pixabay (Pixabay Content License)': 'Sound — Pixabay (Pixabay Content License)', '휘파람': 'Whistle', '실린더 도는 소리': 'Cylinder spin', '칼날 소리': 'Blade', '칼 튕기는 소리': 'Blade deflect', 'Slow Rise — 전투 음악': 'Slow Rise — battle music', '총소리': 'Gunshot', '담배 · 라이터': 'Cigarette · lighter', 'Slow Grumbling Braam — 들판 보스 음악': 'Slow Grumbling Braam — plain boss music', 'Scary Sound — 탄막 소리': 'Scary Sound — barrage', '숨소리 · 까마귀 · 피격 · 소총': 'Breathing · crow · hit · rifle', '글꼴 — SIL Open Font License 1.1': 'Fonts — SIL Open Font License 1.1', '나눔손글씨 펜': 'Nanum Pen Script', '프로그램 — MIT': 'Software — MIT',
  // 연습 · 결투
  '마우스 왼쪽 버튼 +': 'Hold Left Mouse +', '스페이스바': 'Space', '꾹 누르기': '', '마지막': 'On the last', '종소리': 'bell', '에 스페이스바 떼기': ', release Space', '에 손 떼기': ', let go',
  '연습 — 퀵 드로우': 'Practice — Quick Draw', '오른쪽 버튼을 꾹 누르고 있기': 'Hold the button on the right', '마우스 왼쪽 = 총 쥐기, 스페이스바까지 = 조준 (둘 다 꾹)': 'Left Mouse = grip, add Space = aim (hold both)', '딸깍, 딸깍 … 마지막': 'Click, click … on the last', '종소리 전에 떼면 반칙패 — 까마귀·바람 소리는': 'Release before the bell and you lose — crows and wind are', '가짜 신호': 'false signals', '0.26초 안 = 헤드샷 · 0.5초 안 = 가슴 명중 → 연타로 마무리 · 연습은 져도 다시 합니다': 'Within 0.26 s = headshot · within 0.5 s = chest, then mash to finish · practice can be retried',
  '마우스 왼쪽 버튼 + 스페이스바  꾹 누르기': 'Hold  Left Mouse + Space', '버튼을 꾹 누르고 있기': 'Hold the button', '마우스 — 조준 · 클릭 — 발사': 'Mouse — aim · Click — fire', '숫자 버튼 — 빛나는 숫자부터 쏴서 떨어뜨린다': 'Number buttons — shoot down the glowing number first', '숫자키  1 · 2 · 3 · 4  —  빛나는 숫자부터 쏴서 떨어뜨린다': 'Keys  1 · 2 · 3 · 4  —  shoot down the glowing number first', '비가 온다.': 'It is raining.', '마 지 막   내 기': 'T H E   L A S T   W A G E R', '주 점': 'S A L O O N',
  '코냑 — 최후의 저항!': 'Cognac — Last Stand!', '하이볼 — 몸이 먼저 피했다!': 'Highball — your body moved first!', '휠 고르기 · E 마시기': 'Wheel to choose · E to drink', 'E 마시기': 'E to drink',
  '리볼버': 'Revolver', '소총': 'Rifle', '— 승리 —': '— VICTORY —', '— 패배 —': '— DEFEAT —', '한 번 더': 'Again',
  // 술
  '코냑': 'Cognac', '최후의 저항': 'Last Stand', '졌을 때 한 번 버티고 다시 결투한다': 'Survive one defeat and duel again', '데킬라': 'Tequila', '평정심': 'Composure', '퍼펙트(헤드샷) 판정이 0.08초 넓어진다': 'The headshot window is 0.08 s wider', '하이볼': 'Highball', '취중 회피': 'Drunken Dodge', '졌을 때 50% 확률로 총알을 피하고 다시 결투한다': '50% chance to dodge a losing shot and duel again', '구매': 'Buy', '마신다': 'Drink', '지금 마신다': 'Drink now',
  '해골 바텐더': 'Skull Bartender', '바텐더:': 'Bartender:', '“독을 골라 보시지, 친구…”': '“Pick your poison, friend…”',
  // 안내
  '체력': 'HP', '의뢰': 'JOB', '이동': 'Move', '5번 방': 'Room 5', '1번 방': 'Room 1', '2번 방': 'Room 2', '아직 개발 중인 곳입니다': 'Still in development', '토마스 벨': 'Thomas Bell', '바텐더': 'Bartender', '나간다': 'Leave', '찢어진 쪽지': 'Torn note', '총': 'Gun', '쪽지': 'Note', '돌아간다': 'Go back', '심장': 'Heart', '심장을 건넨다': 'Hand over the hearts', '묘': 'Grave', '묘비': 'Gravestone', '세시아': 'Cecia', '우클릭  —  연사': 'Right Click  —  rapid fire', 'SPACE  —  피하기': 'SPACE  —  dodge', '풀려난 채무자': 'The Escaped Debtors', '울창한 숲의 두 묘비': 'Two Graves in the Deep Wood',
  // 쪽지
  '그 불을 받지 마라.': 'Do not take the fire.', '호수 끝에 내 총을': 'I left my gun', '두고 왔다.': 'at the end of the lake.', '5번방 놈들도': 'The ones in Room 5', '처음엔 우리처럼': 'were like us at first', '그자와 계약할 거면': 'If you mean to deal with him', '목숨을 낭비하지 마라...': 'do not waste a life...',
  // 악마의 불
  '불 붙이는 중': 'Lighting', '한 모금': 'One drag', '피운다': 'Smoke', '피우지 않는다': 'Refuse', '정말로 피우지 않으시겠습니까?': 'Are you sure you will not smoke?', '예': 'Yes', '아니요': 'No',
  // 계약
  '받는다': 'Accept', '거절한다': 'Refuse', '계약한다': 'Sign', '이페림논': 'Ipherimnon', '이페리아': 'Ipheria', '해골': 'Skull', '던전지기': 'Dungeon Keeper',
  '들판에 있는 짐승의 수만큼 너에게 목숨을 부여하지. 하지만 짐승이 다 사라진다면 너의 영혼은 내 것이 된다.. 계약하겠나?': 'I will grant you as many lives as there are beasts in the field. But when the last beast is gone, your soul is mine.. Will you sign?',
  // 해골의 의뢰
  '솜씨가 좋더군, 일 하나 맡기고 싶은데': 'You are good. I have a job for you.', '무슨 일이지?': 'What is it?', '5번 방 아래 가둬둔 채무자들이 풀려났어. 처리해줘.': 'The debtors I kept below Room 5 got loose. Deal with them.', '사람을 죽이라고?': 'You want me to kill people?', '사람이었지. 지금은 아니야. 죄책감은 넣어둬.': 'They were people. Not anymore. Put the guilt away.', '보수는?': 'The pay?', '술 한 짝. 살아서 올라오면.': 'A crate of liquor. If you come back up alive.', '2층 5번 방이야. 문은 꼭 닫고.': 'Room 5, upstairs. Shut the door behind you.', '그럼 술이나 마셔.': 'Then just drink.', '일을 잘했군.': 'Good work.',
  // 토마스 벨
  '이보게.': 'You there.', '이제 날짜가 멀지 않았어.': 'The day is not far off now.', '아내의 묘지에 세시아와 함께 가주게.': "Go with Cecia to my wife's grave.", '2층 1번 방으로 나가면 숲이네. 늑대를 조심하게.': 'Room 1 upstairs leads out to the wood. Watch for wolves.', '숲에는 늑대가 있어. 이걸 가져가게.': 'There are wolves in the wood. Take this.', '2층 1번 방으로 나가면 되네.': 'Go out through Room 1, upstairs.', '그런가.': 'I see.', '고맙네.': 'Thank you.',
  '엄마, 저 왔어요.': "Mom, I'm here.", '언니예요.': 'My sister.', '제가 태어나기 전에 죽었대요.': 'They say she died before I was born.', '너도 여기서 살아가려면\n몸 정도는 지킬 줄 알아야 해.': 'If you are going to live out here,\nyou should know how to protect yourself.', '숨을 다 뱉어.': 'Breathe all the way out.', '당기지 말고, 천천히 쥐어.': "Don't pull. Squeeze, slowly.", '다시.': 'Again.', '손이 떨려요.': 'My hands are shaking.', '그게 맞아.': 'They should be.', '살려준다': 'Spare it', '쏜다': 'Shoot',
  // 호숫가의 기사와 딸
  '같잖은 잔재주를 부렸군..': 'A cheap little trick..', '오는 길에 봤지? 죽지도, 살지도 못하는 것들.': 'You saw them on the way, did you not? Things that can neither die nor live.', '죽은 것은 호수로 돌아가 다시 태어나야 해.': 'The dead must return to the lake and be born again.', '그런데 아버지가 그 길을 막았어. 그래서 아무도 끝나지 못하고, 고통만 받고 있지.': 'But my father closed the way. So no one ever ends. They only suffer.', '내 아버지, 이페림논을 죽여줘. 그러면 생명은 다시 흐를 거야.': 'Kill my father, Ipherimnon. Then life will flow again.', '내가 얻는 건?': 'What do I get?', '나의 배우자가 되는 것이다. 나같이 아름다운 존재는 드문데?': 'You become my consort. Beauty such as mine is rare, is it not?', '아버지의 심장은 이 지하에 묶여 있어.': "My father's heart is bound here, underground.", '종을 울려. 벽의 말들이 순서를 알고 있어.': 'Ring the bells. The words on the wall know the order.', '종을 울려. 벽의 말들이 순서를 알고 있어. 실수해서 벌어지는 건 니가 책임져야 해': 'Ring the bells. The words on the wall know the order. If you slip, what follows is yours to answer for.',
  '무릎 꿇은 모습이 잘 어울리시네요, 아버지.': 'Kneeling suits you, Father.', '이제 호수는 제 것입니다.': 'The lake is mine now.', '어차피 당신은 죽지도 않잖아요.': 'It is not as if you can die.', '오만한 나의 딸…': 'My arrogant daughter…', '네가 자랑스럽구나.': 'I am proud of you.',
  '제물이 희생되었다, 이제 남은 제물이 없다': 'An offering has been spent. None remain', '들판에는 충분한 피가 스며들었다...': 'The field has drunk its fill of blood...',
  // 마지막 내기 · 엔딩
  '다 끝났나?': 'All done?', '한 판 남았어. 내 목숨과 미래. 그리고 네 가게.': 'One game left. My life and my future. Against your saloon.', '좋아, 받아주마.': 'Fine. I will take it.', '다시 하지.': 'Again.', '담뱃불도 안 붙였는데 돌아왔군.': 'Back already, and nobody even gave you a light.', '넌 악마보다 더한 놈하고 계약을 한 거야.': 'You signed with something worse than the devil.', '뭐, 죽지 않으니 제대로 가볼까?': 'Well. Since you will not die, shall we do this properly?', '깔끔하게 졌군.': 'A clean loss.', '나중에 술 한번 먹으러 오지.': "I'll come by for a drink sometime.", '외상은 안 돼.': 'No tabs.', '아직 저 여기 직원이죠?': 'I still work here, right?',
  '처음부터 다시': 'Start over', '계속한다': 'Continue', '— 진엔딩 —': '— TRUE ENDING —', '— 배드 엔딩 —': '— BAD ENDING —', '— 일반 엔딩 —': '— NORMAL ENDING —', '— 세 번째 엔딩 —': '— THIRD ENDING —', '— 네 번째 엔딩 —': '— FOURTH ENDING —', '— 다섯 번째 엔딩 —': '— FIFTH ENDING —', '메인 화면에 연옥이 열렸다': 'Purgatory is now open in the main menu', '메뉴에 설정집이 열렸다': 'The Book is now open in the settings menu',
  // 계약서
  '계약일자': 'DATE', '1920년 11월 3일': 'November 3, 1920', '계약내용': 'TERMS', '생명 이관 이행': 'Transfer of life', '실행일자': 'DUE', '1935년 4월 17일': 'April 17, 1935', '계약자': 'NAME', '(서명)': '(sign)',
};
/* 숫자나 다른 글이 섞이는 것 */
const RX = [
  [/^불 러 오 는 중 … (\d+%)$/, (m, a) => 'L O A D I N G … ' + a], [/^모델 로딩 실패: ([^]*)$/, (m, a) => 'Failed to load: ' + a],
  [/^연옥  ·  (.*)$/, (m, a) => 'PURGATORY  ·  ' + a], [/^연습  ·  (.*)$/, (m, a) => 'PRACTICE  ·  ' + a], [/^(\d+)회전  ·  (.*)$/, (m, a, b) => `CYCLE ${a}  ·  ${b}`], [/^마 지 막   내 기(  ·  .*)$/, (m, a) => T('마 지 막   내 기') + a],
  [/^([+−]\d+) 코인$/, (m, a) => a + ' coins'], [/^(\d+) 코인$/, (m, a) => a + ' coins'], [/^코인  (\d+)$/, (m, a) => 'Coins  ' + a], [/^구매 \((\d+) 코인\)$/, (m, a) => `Buy (${a} coins)`],
  [/^보유 술 · (.*)  \(승부 중 E 로 마신다\)$/, (m, a) => 'Carrying · ' + a.split(', ').map(T).join(', ') + '  (press E in a duel to drink)'],
  [/^보관 (\d+)병 · 전체 (\d+) \/ (\d+)(?: · 마신 술 (.*))?$/, (m, a, b, c, d) => `Stored ${a} · Total ${b} / ${c}` + (d ? ' · Drunk ' + T(d) : '')],
  [/^심장  (.*)$/, (m, a) => 'Hearts  ' + a], [/^제물이 희생되었다, 이제 (\d+)마리$/, (m, a) => `An offering has been spent. ${a} remain${a === '1' ? 's' : ''}`],
  [/^(\d+) 프레임   가장 느린 순간 (.*)\n해상도 ([^]*)$/, (m, a, b, c) => `${a} FPS   slowest ${b}\nResolution ${c}`],
  [/^(코냑|데킬라|하이볼) (\d+)$/, (m, a, b) => T(a) + ' ' + b], [/^(코냑|데킬라|하이볼) — (최후의 저항|평정심|취중 회피)$/, (m, a, b) => T(a) + ' — ' + T(b)], [/^(메인 화면에.*) · (메뉴에.*)$/, (m, a, b) => T(a) + ' · ' + T(b)],
];
const HAN = /[가-힣]/, KO = new WeakMap(), subs = [];
export const LANG = { v: 'ko', miss: new Set() };
try { const s = localStorage.getItem('hedera_lang'); LANG.v = s === 'ko' || s === 'en' ? s : /^ko/i.test(navigator.language || '') ? 'ko' : 'en'; } catch (e) {}      // 처음에는 컴퓨터의 언어를 따른다
/* 한국어 → 지금 언어 */
export function T(s) {
  if (LANG.v === 'ko' || !HAN.test(s)) return s; const a = /^\s*/.exec(s)[0], b = /\s*$/.exec(s)[0], k = s.trim(); if (k in EN) return a + EN[k] + b;
  for (const [r, f] of RX) if (r.test(k)) return a + k.replace(r, f) + b; LANG.miss.add(k); return s;
}
export const onLang = f => { subs.push(f); };      // 그림에 새긴 글(쪽지 · 계약서)은 언어가 바뀌면 다시 그린다
const walk = root => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const p = n.parentNode && n.parentNode.nodeName; if (p === 'SCRIPT' || p === 'STYLE') continue; const k = KO.get(n) ?? n.data; if (!HAN.test(k) || (n.parentNode.closest && n.parentNode.closest('[data-raw]'))) continue; KO.set(n, k); const t = T(k); if (n.data !== t) n.data = t; } };
const attrs = () => { for (const e of document.querySelectorAll('[aria-label]')) { const k = KO.get(e) ?? e.getAttribute('aria-label'); KO.set(e, k); e.setAttribute('aria-label', T(k)); } };
for (const [P, k] of [[Node.prototype, 'textContent'], [Element.prototype, 'innerHTML']]) {
  const d = Object.getOwnPropertyDescriptor(P, k); Object.defineProperty(P, k, { ...d, set(v) { d.set.call(this, v); if (LANG.v !== 'ko' && this.nodeType === 1 && typeof v === 'string' && HAN.test(v)) walk(this); } });
}
export function setLang(l) { LANG.v = l; try { localStorage.setItem('hedera_lang', l); } catch (e) {} document.documentElement.lang = l; walk(document.body); attrs(); for (const f of subs) f(l); }
document.documentElement.lang = LANG.v; if (LANG.v !== 'ko') { walk(document.body); attrs(); }
