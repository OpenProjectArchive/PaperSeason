# Paper Season 앱 개발

현재 버전은 기존 웹 화면과 학회 자료를 포함한 Capacitor 9 기반 Android·iOS 개발 프로젝트입니다. 스토어 계정 없이 소스 개발과 웹 미리보기를 진행할 수 있습니다.

## 실행

Node.js 24 이상을 설치한 뒤 프로젝트 폴더에서 실행하세요.

```sh
npm ci
npm run build
npm run preview
```

브라우저에서 http://127.0.0.1:4173 을 여세요. 개발 서버는 이 컴퓨터에서만 접근할 수 있습니다. 웹 미리보기에서는 학회 탐색·관심 저장·언어 전환이 동작합니다. 기기 알림과 휴대폰 공유는 설치된 앱에서 동작합니다.

## Android

Android Studio와 이 프로젝트의 `android/variables.gradle`에 지정된 Android SDK, Gradle에 맞는 JDK를 준비하세요. Android Studio에서 권장 JDK를 사용할 수 있습니다.

```sh
npm run sync
npm run android
```

Android Studio에서 에뮬레이터 또는 USB 디버깅을 허용한 휴대폰을 선택해 실행하세요. Windows의 `npm run sync`는 Android만 동기화합니다. `android/gradlew.bat assembleDebug` 또는 Android Studio의 APK 빌드로 테스트용 APK를 생성할 수 있습니다. 스토어용 서명·키스토어는 아직 설정하지 않았습니다.

## iOS

Mac과 Xcode가 필요합니다. Windows에서 프로젝트 파일은 생성했지만 Swift 패키지 연결과 네이티브 빌드는 확인하지 않았습니다. 프로젝트를 Mac으로 옮긴 뒤 반드시 다음 명령을 실행하세요.

```sh
npm ci
npm run sync
npm run ios
```

Mac의 `npm run sync`는 Android·iOS를 함께 동기화하며 iOS Swift 패키지와 플러그인을 연결합니다. Xcode에서 시뮬레이터를 선택해 실행하세요. 실기기 실행과 배포 시에는 Signing & Capabilities에서 본인의 팀을 지정하세요. Preferences·Filesystem에 필요한 Privacy Manifest를 프로젝트 리소스에 포함했습니다.

## 구현한 기능

- 기존 학회·워크숍 일정, 관심 학회, 한국어·영어 화면을 재사용합니다.
- 앱 화면과 일정 데이터를 포함하여 오프라인에서 실행합니다. 네트워크 폰트는 제거했습니다.
- 네이티브 Preferences를 먼저 읽은 뒤 화면을 실행하여 관심 학회와 언어 설정을 복구합니다. 앱 삭제 시 데이터는 삭제됩니다.
- 내 연구 아래 **앱 설정 · 마감 알림**에서 사용자가 직접 알림을 켭니다. 기본값은 꺼짐입니다.
- 관심 학회의 공식 시각이 공개된 일정에 대해 1·3·7일 전 알림을 예약합니다. 날짜만 있는 일정, 시각의 시간대가 없는 일정, 공식 출처의 날짜가 충돌하는 일정, 심사위원 전용 일정은 제외합니다.
- 가까운 알림을 최대 60개 예약합니다. 관심 학회·언어·알림 시점 변경 및 앱 재진입 시 다시 계산합니다. 앱을 장기간 열지 않으면 다음 알림이 보충되지 않습니다.
- Android 알림은 특별한 정확한 알람 접근 권한을 요청하지 않습니다. 절전·집중 모드 등에 따라 전달이 늦어질 수 있습니다.
- 캘린더 저장은 `.ics` 파일을 앱 캐시에 만들어 휴대폰 공유 화면으로 전달합니다. 캘린더에 자동으로 등록하는 기능은 아닙니다. 공유 가능한 앱은 기기에 따라 다릅니다.
- 외부 공식 출처는 네이티브 브라우저로 엽니다. Android 뒤로 가기는 열린 선택 창을 먼저 닫습니다.

## 일정 갱신

현재 앱은 빌드할 때 포함한 자료를 사용합니다. 기존 웹사이트의 6시간 갱신이 설치된 앱에 자동 반영되지는 않습니다. `conferences.js` 등 최신 자료를 반영하고 앱을 다시 빌드해야 합니다. 첫 정식 출시 전에는 데이터만 갱신하는 통신·캐시 기능과 변경된 마감의 알림 재예약을 추가하는 것이 좋습니다.

## 확인

```sh
npm test
npm run build
npm run test:browser
python -m unittest discover -s scripts -p 'test_*.py'
```

Windows 브라우저 테스트는 설치된 Chrome을 사용합니다. 다른 환경에서는 `npx playwright install chromium`으로 테스트용 브라우저를 준비하세요. 스크린샷은 `.mobile-test/`에 저장합니다.

테스트는 저장 복구·실패 처리, AoE 시간대, 알림 개수 제한과 취소, 실제 브라우저에서 학회 추가·재실행·언어 전환·워크숍 이동·오프라인 자료 실행을 확인합니다. 실제 OS의 알림 전달, 권한 거부 후 복구, 재부팅, `.ics` 공유, iOS 빌드는 실기기에서 별도로 검증해야 합니다.

## 출시 전 남은 작업

- 실제 Android·iPhone에서 권한·알림·공유·접근성 확인
- 일정 데이터 갱신 기능
- 앱 아이콘·스플래시 최종 검수
- 앱 ID `io.openprojectarchive.paperseason` 확정 및 스토어 등록 가능 여부 확인
- 서명, 개인정보처리방침, 스토어 개인정보 신고, 스크린샷, 소개문 준비
- 스토어별 테스트·심사 진행

기존 GitHub Pages 배포는 유지했습니다. 이번 코드는 로컬 `codex/mobile-app` 브랜치에 있으며 원격 저장소에는 올리지 않았습니다.
