# MyTime Mobile

한 주의 할 일을 꺼내 가용 시간에 배치하고, 계획(PLAN)과 실제(DO)를 비교하는 시간 관리 앱입니다. 서버와 로그인 없이 데이터를 휴대폰에만 저장하고, 백업 파일로 다른 휴대폰에 옮깁니다. [myTime](https://github.com/dolshei/myTime)의 앱을 출발점으로 삼아 따로 개발합니다.

## 실행하기

Node.js 22.13 이상이 필요합니다. 네이티브 모듈을 쓰므로 Expo Go가 아닌 개발 빌드로 엽니다.

```bash
npm install
npx expo run:android           # 또는 npx expo run:ios
npm run web                    # 화면 확인용. 알림과 캘린더는 동작하지 않습니다
```

Google 캘린더를 연결하려면 `.env.example`을 `.env.local`로 복사해 클라이언트 ID를 넣습니다. 앱 ID `com.dolshei.mytime.mobile`로 만든 iOS, Android 클라이언트가 필요합니다. 비워 두면 나머지 기능만 동작합니다.

## 구조

| 위치 | 내용 |
| --- | --- |
| `src/app` | 화면(Expo Router) |
| `src/data` | 휴대폰 저장소(SQLite)와 계획·기록 규칙, 백업 |
| `src/lib` | 날짜와 시간표 계산, 알림, 캘린더 |

- 하루는 새벽 3시에 시작합니다. 시각은 플래너 날짜와 그날 새벽 3시부터 지난 분(0~1440)으로 저장하고, 최소 단위는 10분입니다.
- 저장소 구조를 바꿀 때는 `src/data/schema.ts`의 `migrations` 끝에 새 단계를 더하고, `src/data/backup.ts`에서 이전 버전의 백업도 읽게 합니다.

## 백업

설정의 백업과 복원에서 JSON 파일 하나로 만듭니다. 파일은 암호화하지 않습니다. 복원은 지금 데이터를 모두 바꾸며, 한 번 되돌릴 수 있습니다. 알림과 캘린더 연결은 휴대폰마다 달라 백업에 넣지 않습니다.

## 검사

```bash
npm run typecheck && npm run lint && npm test
```
