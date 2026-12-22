# hedĕra
웹캠 핸드트래킹으로 조준·발사하는 서부극 결투 게임. three.js + MediaPipe, Electron으로 exe 패키징.

## 실행
```bash
python3 -m http.server 8000      # 브라우저 개발: http://localhost:8000  (웹캠은 localhost/https 에서만)
npm install && npm start         # Electron 창으로 실행
npm run dist                     # Windows exe(portable) 빌드 → dist/   (Windows 에서 실행 권장)
npm run dist:dir                 # 설치 없는 폴더 빌드 → dist/win-unpacked/hedĕra.exe
```

## 조작
- **조준**: 손을 총 모양으로 — 검지를 곧게 펴고 카메라 앞에서 움직인다 (마우스 모드: `M` 키 / 웹캠 없을 때 자동)
- **발사**: 하단 호흡 게이지가 초록 구간(숨 멈춤)일 때 손을 위로 번쩍 든다 (마우스: 클릭 / Space)
- **빈민가**: WASD 이동, 마우스 시점(클릭으로 고정), Shift 달리기, 검은 비석 앞에서 `E` = 재도전
- `F11` 전체화면 (Electron)

## 흐름
인트로 없이 대치 컷(와이드 → 눈 → 내 손 → 적 손 → 종소리 → 총 뽑기) → 조준 → 승리 시 다음 라운드(5라운드 엔딩)
사망 시 짐마차에 실려 빈민가에서 깨어남 → 비석에서 다시 결투

## 에셋 파이프라인 (Blender / bpy)
| 파일 | 설명 |
|---|---|
| `models/detective.glb` | 원본(T자세, 스킨 없음) |
| `models/detective_rigged.glb` | `tools/rig_detective.py` 로 리깅 (Body / UpperArm / LowerArm, 어깨 부드러운 가중치) |
| `models/slum_collision.json` | `tools/bake_slum_collision.py` 로 구운 2D 충돌 그리드 |
| `models/revolver.glb`, `monolith.glb`, `slum.glb` | Meshy 원본 (최적화 없음) |

```bash
pip install bpy numpy pillow
python tools/rig_detective.py models/detective.glb models/detective_rigged.glb
python tools/bake_slum_collision.py models/slum.glb models/slum_collision.json
```
리볼버 방향/크기는 `index.html` 의 `REVOLVER`, 손에 쥐는 위치는 `GUN_MOUNT` 로 조정.

## 크레딧
- 적(`models/outlaw.glb`) · 2회차 보스(`models/gunslinger.glb`) · 바텐더 해골(`models/skull.glb`): 직접 가져온 모델. 뼈대는 `tools/rig_humanoid.py` + C++ `tools/skinweights.cpp`로 입혔고, 동작은 코드로 만든다
- 연기·불꽃 그림: C++ `tools/fxgen.cpp`가 구워낸 `fx/*.png`
- 총소리/라이터 소리: 사용자 제공 mp3 (`sfx/`)
- 빈민가·주점·짐마차·NPC·바텐더는 코드로 직접 생성, 형사·리볼버·비석은 직접 제작한 모델

## 추가 에셋 출처
- 주민/손님 모델: MakeHuman 커뮤니티 기본 몸 메쉬 (CC0) → `tools/make_civilian.py` 로 뼈대·스키닝·부위별 재질 처리

## 모바일 / 웹 버전
- `docs/` 폴더가 폰 브라우저용 가벼운 번들이에요 (`tools/make_docs.sh` 로 생성). GitHub Pages(main /docs)로 열면 https://sarsf-ai.github.io/dungul/ 에서 폰으로 바로 실행됩니다.
- 폰: 가로 모드, 가로 화면 그대로 폰을 기울여(자이로) 조준, 오른쪽 아래 `발 사` 버튼, 왼쪽 조이스틱으로 걷기.

- 술병 모델: Poly Haven "Wine Bottles 01" (CC0). 술은 조준 중 E키로 마십니다(하트 +1, 술 능력 발동).
- 기사 모델: OpenGameArt "Knight (Rigged - Mid Poly)" (CC0, Pomile) — 어두운 재질로 바꾸고 왕좌에 앉은 자세로 만들어 사용. 왕좌의 방은 직접 제작.
- 상인 NPC 모델: Sketchfab "Low poly Middle Eastern merchants NPC" (사용자 제공, 라이선스 확인 필요) — 모델 비율에 맞춰 직접 뼈대·스키닝 (tools/make_merchant.py).
- 엘프 수호자 모델: "Low poly character animated - elf guardian" (사용자 제공, 라이선스 확인 필요) — 왕좌 앞에 서 있는 계약자로 사용.
- 스토리 분기: 4라운드 → 사망 후 담배 선택지에서 30초 기다리면 "피지 않는다"(숨은 선택지) → 왕좌의 방에서 기사와 계약 → 2회차 보스 처치 후 주점에서 히든 보스(해골 바텐더) → 주점 주인 엔딩.
