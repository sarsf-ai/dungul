# hedĕra
마우스 왼쪽 버튼 + 스페이스바로 하는 퀵 드로우(1대1 결투) 서부극. three.js, Electron으로 exe 패키징.

## 실행
```bash
python3 -m http.server 8000      # 브라우저 개발: http://localhost:8000
npm install && npm start         # Electron 창으로 실행
npm run dist                     # Windows exe(portable) 빌드 → dist/   (Windows 에서 실행 권장)
npm run dist:dir                 # 설치 없는 폴더 빌드 → dist/win-unpacked/hedĕra.exe
```

## 조작
- **준비**: 마우스 왼쪽 버튼과 스페이스바를 동시에 꾹 누른다. 신호가 3번 울린다(딸깍·딸깍·종소리). 2~3번째 사이에 가짜 신호(까마귀·바람, 40%)가 낄 수 있다.
- **발사**: 마지막 종소리 뒤 스페이스바를 뗀다. 0.22초 안 = 헤드샷(즉사), 0.5초 안 = 가슴 명중(연타 성공 시 승리), 그 뒤 = 패배. 종소리 전에 떼면 반칙패(적이 0.63초 만에 쏜다). (모바일: 오른쪽 버튼)
- **보스전** (4라운드): 보스가 약 3초 동안 단검·폭탄을 던진다. 빛나는(가장 가까운) 숫자를 `1`~`4` 로 눌러 격추 → 보스가 빈틈을 보이면 3신호 결투로 피해를 준다(퍼펙트 2칸, 일반 1칸). 틀린 숫자를 누르면 바로 피해를 입는다(날아오던 것도 그대로 날아온다), 폭탄을 맞히면 날아오던 것이 함께 터진다. 보스와의 결투는 퍼펙트가 0.2초(2칸), 그보다 늦으면(0.5초 안) 보스가 반격하려 하고 스페이스바 연타에 성공해야 1칸, 실패하면 내가 맞는다.
- **빈민가**: WASD 이동, 마우스 시점(클릭으로 고정), Shift 달리기, 검은 비석 앞에서 `E` = 재도전
- `Esc` 설정(일시정지 · 전체화면 창모드/창모드 · 화질 · 임팩트 프레임 켜기/끄기 · 처음부터 시작 · 나가기), `F11` 화면 전환 (Electron)

## 흐름
인트로 없이 대치 컷(와이드 → 눈 → 내 손 → 적 손 → 종소리 → 총 뽑기) → 조준 → 승리 시 다음 라운드(5라운드 엔딩)
사망 시 짐마차에 실려 빈민가에서 깨어남 → 비석에서 다시 결투

## 상대 (1~3라운드)
- **속임수꾼**: 휘파람(`sfx/whistle.mp3`, 사용자 제공 · Pixabay freesound_community "short whistle")으로 가짜 신호를 2~4번 섞는다.
- **성질 급한 놈**: 신호 간격이 짧고 빠르다.
- **침묵하는 놈**: 종소리도 불빛도 없다. 손이 움직이는 순간이 신호다(판정은 조금 너그럽다).
- 회전마다 나오는 순서가 다르고, 장면·버릇·옷 색으로 미리 알아볼 수 있다. 설정은 `STYLE_SEQ` · `qdRhythm`.
- 쓰러지는 동작(`ragdoll.js`): 미리 만든 동작이 아니라 뼈대에 무게·관절 한계·바닥 마찰을 계산하는 물리. 머리를 맞으면 그대로 무너지고, 가슴을 맞으면 버티다 주저앉는다.

## 세계관: 빚과 영혼
1. 해골에게 진 빚은 돈이 아니라 목숨이다. 기한이 되면 처단자가 거두러 간다. 일반 엔딩의 주인공이 그 처단자다. 세시아는 어려서 죽었고, 아버지(토마스 벨)는 딸을 살리는 대신 딸이 성인이 되는 날 자기 목숨을 내주기로 계약했다. 그날이 엔딩의 그 밤이다. 주인공도 세시아도 이 사실을 모른다.
2. 죽은 채무자의 영혼은 5번 방 아래 지하미궁에서 시체 같은 몸으로 되살아나 노예처럼 일한다.
3. 심장은 그 영혼의 조각이다. 주인공이 거두어 바치면 영혼은 미궁에서 풀려난다.
4. 풀려난 영혼은 호숫가에서 짐승으로 살아간다. 호숫가는 천국과 지옥의 경계이자, 새 생명이 태어나기 전에 머무는 곳이다.

이 설정은 대사 없이 두 장면으로 보여 준다. 심장을 건넨 뒤 새벽 호숫가에서 짐승 한 마리가 처음 일어서고(`lakeBirth`, `horse.js` 의 `birth`·`rise`, 클릭하면 넘어감), 일반 엔딩에서는 총성 뒤에 튄 피가 계약서의 빈 서명란을 채운다(`agent.js` 의 `contract`).

## 의뢰 「풀려난 채무자」 (지하던전)
주점 바텐더에게 처음 말을 걸면(`E`) 바로 의뢰를 준다(거절하면 다음 방문에 다시, 의뢰 진행은 저장하지 않고 판마다 새로) → 2층 5번 방 → 지하던전. 방마다 한 명씩 있는 채무자 여섯을 실시간으로 처리하고 심장(`E`)을 모아 안쪽 던전지기에게 건네면 호숫가의 짧은 장면을 거쳐 주점으로 돌아와 술 세 병(코냑·데킬라·하이볼)을 받는다.
- 왼쪽 클릭 발사, `R` 장전(탄창 9발), 몸통 세 발 · 머리 두 발. 붙잡히면 스페이스를 누르고 있다가 원이 겹칠 때 떼어 뿌리치고 속사.
- 방마다 버릇이 다르다: 비틀거리는 놈, 갑자기 뛰는 놈, 기어오는 놈, 죽은 척하는 놈 (`KINDS`).
- 쓰러지면 입구에서 다시 시작(거둔 심장은 그대로). 입구 문 `E` = 주점으로 나가기.
- 방과 방 사이는 긴 통로로 떨어져 있다(방마다 옮긴 거리 = `OFF`). 던전지기와 이페리아가 있는 성소는 지하 2층이고, 팔각 수직굴의 나선 계단(두 바퀴 반, 9m)으로 내려간다. 플레이어만 이 계단을 쓴다.
- `dungeon.js` 던전 짓기·빛 굽기·길찾기 / `debtor.js` 인물 재질·움직임 / `dungeonplay.js` 전투·퀘스트. 돌 무늬는 `tools/make_dungeon_tex.py`, 뼈대는 `tools/rig_tpose.py`.

### 기사의 심장 (세 번째 엔딩)
던전 방 네 곳에 숨은 말 그림의 총알 자국(1~4개)이 순서다. 그 순서로 네 방의 종을 쏜다. 맞힌 방은 불이 파랗게 바뀌고, 틀리면 쌍둥이 괴물이 나온다. 다 풀면 숨은 방이 열리고, 사슬에 묶인 심장을 부수면 호숫가로 옮겨져 기사와 겨룬다.

### 이페림논 결투
심장을 부수면 호숫가에서 깨어난다. 다리 위에서 심장을 움켜쥔 이페림논에게 말을 걸면(`E`) 결투가 시작된다. 칼은 허공에 떠서 손짓을 따라 움직이고, 숫자 `1`–`4` 로 받아친다(여섯 가지 공격). 가끔 손아귀가 솟아 붙잡는다: 스페이스바를 눌러 쥐었다가 원이 겹칠 때 뗀다. 던전보다 빠르고(0.62초), 틀리거나 늦으면 체력 한 칸. 칼과 몸은 `knight.js`, 손아귀·푸른 불길·사슬은 `lakefx.js`.

### 이페리아 — 기사의 딸 (네 번째 엔딩)
대검을 든 던전지기 뒤편 왕좌에 앉은 기사의 딸에게 말을 건다(`E`). 계약한 뒤 심장을 부수고 이페림논을 이기면 이페리아가 푸른 불길에서 나와 손짓으로 사슬을 불러 묶고, 네 번째 엔딩이 나온다. 거절하거나 만나지 않으면 세 번째 엔딩 그대로다. 계약은 저장되지 않는다. 인물·자세·재질은 `daughter.js`, 컷은 `index.html` 의 `vowCuts`.
- 쌍둥이: 책 던지기(25, 움직여 피함) / 두 머리가 마주보면 시야가 흐려지고 1초에 5씩 깎임. 한쪽 머리를 부수면 풀리고 2초 동안 비틀거린다.
- 기사: 3연격을 숫자 순서대로 패닝으로 쳐낸다. 세 번 다 막으면 한 칸. 세 칸을 비우면 종소리에 맞춰 마지막 한 발.
- 이기면 말들이 풀려나 호숫가 반대편으로 걸어간다. 담보 목숨도 사라져 그 뒤에 죽으면 끝이다.
- `dgpuzzle.js` 종·그림·숨은 방 / `twin.js` 쌍둥이 / `knight.js` 기사 결투. 쌍둥이 모델(`models/twin.glb`): 사용자 제공.

머리는 `tools/make_mane.py`가 원본 모델을 손본 것이다: 앞머리는 원본 모양 그대로 이마에 붙이고, 세 갈래로 끝나는 옆머리는 정수리부터 이어지는 넓은 다발로 다시 만든다. 컨셉 그림처럼 붓자국이 겹친 무광 머릿결은 `mane.js`가 그린다.

## 설정집
진엔딩을 보면 `Esc` 메뉴에 열린다. 글은 `novel.js`, ←/→ 로 장을 넘긴다. 영어판은 `novel_en.js`.

### 언어

한국어 · English. 첫 화면이나 `Esc` 에서 고르고, 처음에는 컴퓨터의 언어를 따른다. 코드에는 한국어로만 쓰고 짝은 `lang.js` 에 적는다. 새 글을 넣으면 `lang.js` 의 `EN` 에도 한 줄 넣는다.

## 연옥
일반 엔딩이나 진엔딩을 보면 메인 화면에 열린다(`hedera_clear`). 일반 적과 보스(5판마다 1~3판)가 무작위로 섞여 10판. 무기(리볼버/소총)는 5판마다 한 번, 1판과 6판 앞에서 고른다. 해골 보스는 진엔딩을 본 뒤에만 나온다. 이야기 저장·코인에는 영향이 없다.

## 에셋 파이프라인 (Blender / bpy)
| 파일 | 설명 |
|---|---|
| `models/hero.glb` | 플레이어. 직접 제작한 모델을 `tools/fill_hero.py` 로 뚫린 곳을 메운 것. `hero.js` 가 뼈·눈꺼풀을 움직인다. 눈동자·찡그림은 얼굴 그림을 정면에서 다시 뽑아 셰이더(`EYES_GLSL`)로 밀고 당긴다. 장면마다 `hero.look`(볼 곳, 월드 좌표)·`hero.focus`(0~1, 눈을 가늘게 뜨는 정도)를 매 순간 정해 주고, 비워 두면 눈앞의 사람을 본다 |
| `models/sesia.glb` | 세시아. 주점에서 일하는 딸. 받은 모델 그대로 쓰고, 일하기·자세·피와 옷의 변화는 `heir.js` 가 만든다 |
| `models/father.glb` | 세시아의 아버지(사용자 제공, AI로 만든 모델). 바에 앉아 술을 마신다. 앉은 자세·한 모금·엔딩의 죽음은 `father.js` 가 만든다 |
| `models/twinface.glb` | 던전 쌍둥이의 얼굴 (옛 플레이어 모델에서 얼굴만 남긴 것) |
| `models/revolver.glb`, `monolith.glb` | Meshy 원본 |

모델의 그림은 `tools/opt_models.py` 로 화소 손실 없이 WebP로 바꿔 담았다.
리볼버 방향/크기는 `index.html` 의 `REVOLVER`, 손에 쥐는 위치는 `GUN_MOUNT` 로 조정.

## 크레딧
- 갓 쓴 자객(`models/outlaw.glb`, 비 오는 날의 보스도 같은 모델): 설정화에서 `tools/gat_tex.py`(그림) → `tools/gat_model.py`(형태·뼈대)로 만든 모델. 장갑 손과 총 쥐기는 `gat.js`
- 2회전 보스(`models/gunslinger.glb`) · 해골 바텐더의 몸(`models/skull_body.glb`)과 머리(`models/skull.glb`): 직접 가져온 모델. 뼈대는 `tools/rig_humanoid.py` + C++ `tools/skinweights.cpp`로 입혔고, 동작은 코드로 만든다
- 연기·불꽃 그림: C++ `tools/fxgen.cpp`가 구워낸 `fx/*.png`
- 실린더 도는 소리(sfx/spin.mp3): Pixabay, freesound_community "revolver-spin" (사용자 제공)
- 칼날 소리(sfx/blade.mp3): Pixabay, floraphonic "Metal Blade Slice 61" (사용자 제공)
- 총소리(flutie8211)·담배와 라이터(freesound_community)·숨소리·까마귀·피격·소총 발사와 장전: Pixabay (Pixabay Content License)
- 빈민가·주점·짐마차·NPC·바텐더는 코드로 직접 생성, 주인공·리볼버·비석은 직접 제작한 모델

## 추가 에셋 출처

## 모바일 / 웹 버전
- `docs/` 폴더가 폰 브라우저용 가벼운 번들이에요 (`tools/make_docs.sh` 로 생성). GitHub Pages(main /docs)로 열면 https://sarsf-ai.github.io/dungul/ 에서 폰으로 바로 실행됩니다.
- 폰: 가로 모드, 가로 화면 그대로 폰을 기울여(자이로) 조준, 오른쪽 아래 `발 사` 버튼, 왼쪽 조이스틱으로 걷기.

- 술병 모델: Poly Haven "Wine Bottles 01" (CC0). 술은 조준 중 E키로 마십니다(하트 +1, 술 능력 발동).
- 1인칭 장갑(양손) 모델: "Tactical Combat Gloves 3D Model" by Exactly (https://sketchfab.com/3d-models/tactical-combat-gloves-3d-model-fda69c63c472449f8ded80a9e6d91562), CC BY 4.0 — 손가락 마디에 뼈를 심어 사용 (tools/make_hands.py).
- 주점 주인 모자 모델: "Cowboy Hat" by Pieter Ferreira (https://sketchfab.com/3d-models/cowboy-hat-13943f326b8041c0a26ee19f41cabdb6), CC BY 4.0.
- 단검 모델: "Dagger" by Michael Belo (https://sketchfab.com/3d-models/dagger-0190eeb10fa74ea0a8408c402142ed91), CC BY 4.0.
- 폭탄 모델: "Bomb" by Zambur (https://sketchfab.com/3d-models/bomb-f9a355d8d3ad41419d983aa6ecaa0f5c), CC BY 4.0.
- 단검 격추음(sfx/parry.mp3): Pixabay, Dragon Studio "Sword Breaking Sound Effect" (Pixabay Content License).
- 일반 적(도적, 1~3라운드와 연옥) 모델(`models/bandit.glb`): 사용자 제공 모델. 머리·두건 조각, 상처, 피는 `bandit.js`.
- 상인 NPC 모델: Sketchfab "Low poly Middle Eastern merchants NPC" by Nisa Nurul Azizah, CC BY 4.0 — 모델 비율에 맞춰 직접 뼈대·스키닝 (tools/make_merchant.py).
- 이페림논(호숫가의 기사) 모델(`models/deity.glb`): 사용자 제공 모델. 뼈 이름 맞추기, 손 방향 마디, 빛을 받는 재질은 `deity.js`.
- 스토리 분기: 사망 후 담배 앞에서 "피운다 / 피우지 않는다"를 고른다. 피우지 않는다 → "정말로 피우지 않으시겠습니까?" → 예 → 호숫가의 다리에서 엘프 기사와 계약 → 쓰러졌던 라운드로 복귀. 계약하면 호숫가의 짐승 네 마리(말 4)가 담보 목숨이 된다(화면 위 ◈). 죽을 때마다 한 마리가 대신 쓰러지고, 호숫가로 돌아가지 않고 **그 자리에서 바로 다시 선다**(`index.html` 의 `pactSave`. 일반 라운드는 신호부터 다시, 보스는 깎아 둔 보스 체력 그대로). 네 목숨을 다 쓴 뒤 또 죽으면(히든보스전 포함) 몸이 먼지로 흩어지고 해골만 남는 배드 엔딩.
- 담배 장면에서 악마의 손등에 박힌 눈알이 마우스 포인터를 따라 굴러간다.
- 1회전 2라운드: 이겨도 밤의 주점 앞에서 담배에 불을 붙이다 기습당하는 컷신(약 18.5초, `porch.js`: 점화 → 감지 → 느린 피격 → 돌아서 패닝 세 발로 반격 → 두 발에 한쪽·양쪽 무릎 → 확인사살 → 흙바닥. 무릎 꿇은 몸과 넘어가는 순서는 `kneel`)으로 한 번 죽는다 → 담배(악마)/기사 선택 → 3라운드로 이어진다. 이미 계약했다면 나오지 않는다.
- 호숫가 음악: `sfx/shore.mp3` (제작자가 AI로 생성, 60%). 물소리와 함께 호숫가 맵에서만 난다. 다리 동쪽 길을 따라 호수 뒤편 끝까지 가면(걸어서 약 40초) 해골과 쪽지가 있다(E).
- 비밀무기(소총, `models/rifle.glb`): 주점 계단으로 2층에 올라가 2호실 앞의 찢어진 쪽지를 줍는다(E) → 호수 끝 해골 옆에 총이 놓인다(E). 얻은 뒤로는 모든 라운드에서 리볼버 대신 총만 나오고, 늦지 않게 맞히면 언제나 퍼펙트. 쪽지 글은 `index.html` 의 `TORN_TXT` 에 넣는다. 소리: `sfx/rifle_shot.mp3`, `sfx/rifle_reload.mp3`.
- 소총 탄창은 전투에 들어갈 때 한 번만 갈아 끼우고, 꽂히는 순간 리볼버와 같은 임팩트 프레임이 나온다.
- 도적 얼굴(`mug.js`, `fx/mug.webp`): 얼굴 텍스처를 따로 그려 모델 위에 입힌다. 눈은 두건 그늘에 묻혀 보이지 않는 것이 맞다. 그림은 `tools/mug_paint.js` 로 만든다.
- 피 웅덩이(`pool.js`): 그림을 늘리지 않고 매 순간 모양을 계산해 번진다. 비가 오면 물에 풀려 흐려진다.
- 심장 줍기(`pocket.js`): 왼손으로 집어 왼쪽 주머니에 넣는다.
- 피격 소리 `sfx/hit.mp3`. 계약 뒤 목숨을 잃을 때마다 “제물이 희생되었다, 이제 N마리” 자막.
- 총 반동(감쇠 용수철)·화약 연기·총구 잔연·탄피는 1인칭 리볼버와 소총에 모두 적용된다.
- 일반 엔딩: 계약 없이 3회전을 이기면 해골의 처단자가 되어 빚을 갚지 못한 채무자들을 처단한다(`agent.js`). 세시아의 아버지도 그 채무자 가운데 하나다. 주점에서 아버지를 잃은 딸 세시아가 등 뒤에서 총을 겨누고, 이때 플레이어가 세시아의 눈으로 직접 여섯 발을 쏜다(마우스로 겨누고 왼쪽 클릭). 주인공은 습관처럼 반격한 뒤 담배를 물려 계약을 넘기고 먼지가 되며, 세시아가 새로운 처단자가 된다.
- 스토리 분기 보충: 계약하지 않으면 악마가 계속 불을 건네고, 진행·죽음이 쌓일수록 붙이는 속도가 빨라진다(최대 2.7배).
- 숨은 마지막 내기: 계약한 채 3회전을 이기고 주점으로 돌아와 해골에게 말을 걸면 시작. 결투는 주점 안에서 벌어진다. 첫 죽음 → 그 자리에서 부활 컷신 → 불이 꺼진다, 이후 죽음은 남은 담보 목숨이 있는 동안 연출 없이 즉시 부활 → 승리하면 진엔딩.
- 해골 주점 주인과의 싸움(`skullfight.js`)은 다른 보스와 규칙이 다르다. **마우스 조준 + 클릭**으로 싸우고 세 막으로 나뉜다. ① 술병: 바 뒤에서 던지는 병을 쏴 떨어뜨린다. 한 병도 놓치지 않으면 잠깐 멈춘 해골을 직접 쏠 수 있다(머리 2칸, 몸 1칸). ② 불 꺼진 주점: 푸른 불이 붙은 머리 셋 가운데 이를 달그락거리는 하나만 진짜. 가짜를 쏘거나 늦으면 다친다. ③ 등 하나가 켜지고 3신호 결투 한 번으로 끝난다. 한 번 죽거나 체력을 4칸까지 깎으면 ②로 넘어간다. 연옥의 해골도 같다.
- 쓰러진 뒤 악마의 불을 받으면 곧바로 같은 라운드의 결투로 돌아간다.
- 진행: 1회전(4라운드) → 주점에서 술 구입 → 2회전(4라운드) → 주점(토마스 벨의 의뢰) → 3회전(3라운드: 일반 적 둘 + 다시 나타난 1회전 보스, 비) → 끝(기사와 계약했다면 주점의 마지막 내기). 게임을 켜면 항상 1회전부터(코인은 유지).
- 의뢰 「울창한 숲의 두 묘비」(`forest.js` 숲, `forestplay.js` 진행): 2회전을 이긴 뒤 주점에서 토마스 벨이 부르며 돌아앉아 손짓한다. 말을 건다(E). 비밀무기가 없으면 여기서 소총을 준다 → 2층 1번 방 → 약 100m 숲길. 30m 에서 한 마리가 플레이어를 덮치고(던전과 같은 SPACE 원, 떼어내면 속사로 처리), 60m 에 한 마리, 80m 에 두 마리가 세시아를 노린다(쓰러지면 그 무리부터 다시. 배치는 `forestplay.js` 의 `PACK`·`WAVE`) → 어머니의 묘 → CECILIA 묘비 → 세시아에게 총을 가르친다 → 주점, 코냑 한 병.
- 세시아의 원래 이름은 세실리아. 본인은 CECILIA 묘비를 태어나기 전에 죽은 언니의 것으로 안다.
- 세시아의 손과 늑대의 발은 모델의 것을 떼고 `hands.js` 가 새로 빚는다(손가락 다섯·마디·손톱 / 발가락·발톱·발바닥). 모델을 바꿔도 뼈 이름이 같으면 그대로 붙는다.
- 새끼 늑대(`models/pup.glb`, 사용자 제공)의 걸음·앉기·눈길·따라다니기는 `pup.js` 가 만든다. 숲의 두 묘비에서 총을 배우고 돌아 나오는 길에 만난다. 살려 주면 주점에서 세시아를 따라다닌다.
- 걷고 뛸 때의 총(던전·숲): `index.html` 의 `gunWalk`. 발소리에 맞춘 8자 흔들림·발 닿는 충격·시점 관성·옆걸음 기울기·질주 자세·뛴 뒤의 숨.
- 진엔딩·배드 엔딩 뒤의 「돌아간다」는 2회전을 마친 주점에서 다시 시작한다(`index.html` 의 `forkOn`). 의뢰·새끼 늑대·계약은 처음 상태로, 코인·술·소총은 그대로. 다시 읽어 들이지 않는다.
- 진엔딩의 끝(`backHome`): 가게 문 아래로 구두만 보이며 또각또각 들어온다(`sfxHeel`, 뒤꿈치가 닿는 순간에 맞춘 소리) → 카메라가 천천히 올라가 세시아의 얼굴, "아직 저 여기 직원이죠?" → 주인공이 술잔을 슥 밀고 카메라가 잔을 따라간다 → 바 의자에 앉아 잔을 받아 쥐고 웃는 세시아(`heir.js` 의 `seat`·`hold`) → 두 사람이 함께 보이는 와이드 샷. 잔을 닦는 두 손은 `wipe.js`: 손가락은 잔에 닿을 때까지 굽히고(`wrap`), 행주는 점을 이은 천(`step`)이라 무게대로 늘어진다. 허공에 멈춘 카드·동전(`saloon.js` 의 `V.air`)은 이 엔딩에서만 사라진다.
- **다섯 번째 엔딩**: 새끼 늑대를 살려 준 회차의 일반 엔딩은 갈라진다. 세시아가 쏘지 않기로 하지만 떨리던 손이 방아쇠를 당기고, 총알이 가면의 끈을 끊는다. 가면이 금이 가고 조각나 부서지며 주인공은 계약에서 풀려난다(`agent.js` 의 `K.pi` 이후). 엔딩 장면에는 새끼 늑대가 나오지 않는다.
- 컷신 넘기기: 한 번 깨기 전에는 처음 보는 컷신을 넘길 수 없다(`index.html` 의 `cutSkip`). 이미 끝까지 본 컷신은 다시 할 때 넘길 수 있다.
- 늑대 모델 바꾸기: `models/wolf.glb` 를 같은 이름의 동작(Idle, Walk, Run)이 든 파일로 바꾼다.
- 숲 텍스처(`fx/fr_*`): `tools/make_forest_tex.py` 로 직접 제작. 숲 음악(`sfx/forest.mp3`): 제작자가 AI로 생성.
- 계곡의 팔라디안 브릿지(`vale.js`): 설정화를 바탕으로 지형·다리·숲·소·텍스처를 모두 코드로 직접 제작. 물 반사는 three.js Reflector(MIT) 사용.
- 주점 실내(`saloon.js`): 설정화를 바탕으로 만든 '시간이 멈춘' 디오라마. 2층 발코니·계단·거울 진열장·마차바퀴 샹들리에·문과 창에서 새어드는 빛기둥까지 모두 코드로 직접 제작. 움직이는 것은 해골 바텐더뿐.
- 이펙트(`vfx.js`): 그림을 붙이지 않고 셰이더로 직접 계산. 검은 불꽃·폭발·연기는 부피 레이마칭, 불티는 정점 셰이더 입자, 부활은 윤곽 발광+노이즈 디졸브, 충격파·아지랑이는 화면 왜곡 패스.
- 전투 음악(sfx/battle.mp3): Pixabay, nickpanek "Slow Rise (Cinematic Tense Cello)" (Pixabay Content License). 일반 결투는 앞 20초만 되풀이하고 보스전·호수 결투는 곡 전체가 나온다. 총을 쥐고 신호를 기다리는 동안은 밖에서 들리듯 먹먹하게 작아진다.
- 주점 음악(sfx/saloon.mp3): "the midnight border crossing", 제작자가 AI로 생성.
- 호숫가의 말(`horse.js`, `models/horse.glb`): "Horse" by MAXDESIGN-3D (https://sketchfab.com/3d-models/horse-6d0f9c1ce82f41048a282b6c47a50684), CC BY 4.0. 모델에 든 애니메이션을 질주·걷기·머리 털기·앞발 구르기·둘러보기·풀 뜯기로 나눠 쓰고, 네 마리가 들판을 스스로 돌아다닌다. 네 마리가 곧 기사에게 담보로 잡힌 목숨이다.
- 비밀무기(소총)는 저장하지 않는다. 이야기를 새로 시작하면 다시 찾아야 한다.

- 설정(Esc): 전체 소리·음악·마우스 속도·화질(높음/보통/낮음). `localStorage.hedera_set` 에 진행과 따로 저장. 화질은 `QUAL` 표(해상도·계단 줄이기·그림자 크기)로 조정.
- 글꼴: `vendor/fonts` 에 Noto Serif KR·Noto Sans KR·나눔손글씨 펜을 넣어 배포한다 (SIL OFL 1.1, 라이선스 파일 동봉).

## 출처 표기 목록 (CC BY 4.0 모델)
게임 안에서는 Esc 설정 → '만든 사람들'에 나온다. 모델을 바꾸면 두 곳을 함께 고친다. 모두 게임에 맞게 고쳐 썼다(뼈대·재질·크기). 라이선스: https://creativecommons.org/licenses/by/4.0/

| 모델 | 만든 사람 | 주소 |
|---|---|---|
| Bomb | Zambur | https://sketchfab.com/3d-models/bomb-f9a355d8d3ad41419d983aa6ecaa0f5c |
| cigarette - smoke on | kamiaraskaridesign | https://sketchfab.com/3d-models/cigarette-smoke-on-952f2a35aa444e2f8e7a093b9c806686 |
| Cowboy Hat | Pieter Ferreira | https://sketchfab.com/3d-models/cowboy-hat-13943f326b8041c0a26ee19f41cabdb6 |
| Dagger | Michael Belo | https://sketchfab.com/3d-models/dagger-0190eeb10fa74ea0a8408c402142ed91 |
| Demon Hand | Ouail | https://sketchfab.com/3d-models/demon-hand-59c18cd66d24474580584bb10109d7a8 |
| Frowning Skull (Game Model) | Michael Makivic | https://sketchfab.com/3d-models/frowning-skull-game-model-014e926cd0944429be350ca97f9022bb |
| Gunslinger | lautarosoumoulou | https://sketchfab.com/3d-models/gunslinger-7662070201db477fb3c5e3075e44e904 |
| Horse | MAXDESIGN-3D | https://sketchfab.com/3d-models/horse-6d0f9c1ce82f41048a282b6c47a50684 |
| Low Poly Middle Eastern Merchants NPC | Nisa Nurul Azizah | https://sketchfab.com/3d-models/low-poly-middle-eastern-merchants-npc-f7627b98a48b493fbce8f68693b86a5e |
| Midnight Outlaw Shadow Character 3D Model Free | iRahulRajput | https://sketchfab.com/3d-models/midnight-outlaw-shadow-character-3d-model-free-e8b29a6c85164173941569cb1aca6d9f |
| Tactical Combat Gloves 3D Model | Exactly | https://sketchfab.com/3d-models/tactical-combat-gloves-3d-model-fda69c63c472449f8ded80a9e6d91562 |
- 던전지기(`models/keeper.glb`) · 풀려난 채무자(`models/debtor.glb`): 사용자 제공 모델. 던전 음악(`sfx/dungeon.mp3`): 사용자가 AI로 만든 곡.

- 늑대(`models/wolf.glb`): 제작자 제공 모델. 물기·움찔·쓰러짐은 `forestplay.js` 의 `wolfPose` 가 만든다.

## 그 밖의 모델 · 음악 (제작자 확인, 2026-12-26)
- 리볼버·소총·비석·던전지기·채무자·쌍둥이(얼굴 포함): Meshy 유료 요금제로 제작.
- 주인공·세시아·세시아의 아버지·도적·이페림논·이페리아·늑대·새끼 늑대: 제작자가 AI로 제작.
- 음악(`saloon` `shore` `dungeon` `ending` `ending2` `forest` `plain`): 제작자가 AI로 제작.
- 들판 보스 음악(sfx/colossus.ogg): fronbondi_skegs "SFX Slow Grumbling Braam Ambient Background Sound Effect" 453139 (Pixabay Content License). 이어지게 다듬어 되풀이한다.
- 탄막 소환 소리(sfx/orbs.mp3): magiaz "Scary Sound" 492848 (Pixabay Content License). 60% 크기로 낮추고, 소리의 정점을 탄이 나오는 순간에 맞춘다.
