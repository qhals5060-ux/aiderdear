# 문해와 사유

[학원 관리](https://aiderdear-1bbca.web.app/)는 Google 계정으로 로그인합니다. 새 강사는 빈 화면에서 강좌와 시간표를 등록합니다. 수업 종료 시각이 정해지지 않았다면 시작 시각만 넣어도 됩니다.

## 개인 기록과 게시판

- 일정, 수강생, 개인 강좌, 출결, 과제, 시험, 도서, 첨삭과 학부모 피드백은 로그인한 사용자 UID에 따라 구분합니다.
- 공지사항의 전체 게시 글과 학원 교재는 로그인한 모든 Google 사용자가 볼 수 있습니다. 별도 학원 명단을 대조하지 않습니다. 공유물의 편집과 삭제는 작성자에게만 허용합니다. 학생이나 강좌를 연결할 때는 나만 보기를 사용합니다.
- 피드백과 결제 요청은 복사해 직접 전달합니다. 문자 발송과 실결제는 처리하지 않습니다.
- 개인 백업은 첨삭 원본을 포함하며 공용 자료는 제외합니다. 첨삭은 파일당 5MiB, 계정당 총 80MiB의 앱 한도가 있습니다. 교재는 PDF 한 권당 5MiB입니다.
- 자료는 Firebase Auth와 Firestore에 보관하며 첨부 원본은 384KiB 단위로 나누어 요청할 때만 읽습니다. 정적 배포 경로에는 학생 데이터와 교재 원본을 포함하지 않습니다. 로컬 저장 모드는 개발 테스트에서만 사용할 수 있습니다.
- Spark 요금제를 유지합니다. 무료 한도에 도달하면 서비스가 제한될 수 있습니다. 유료 저장소와 결제 서비스는 사용하지 않습니다.

## 개발

```sh
npm run check
npm test
npm run build
firebase deploy --only hosting,firestore:rules --project aiderdear-1bbca
```

기존 Vercel 주소는 Firebase Hosting으로 이동합니다. Firebase JS SDK는 Google CDN에서 가져옵니다. `ACADEMY_FAKE_IDB`에 fake-indexeddb ESM 경로를 지정하면 브라우저 저장소 통합 시험도 실행합니다.

## 홈 화면 앱

[설치 안내](https://aiderdear-1bbca.web.app/#install)를 휴대폰에서 엽니다. iPhone과 iPad는 Safari의 공유 메뉴에서 홈 화면에 추가하고 웹 앱으로 열기를 켭니다. Android는 Chrome의 설치 메뉴를 사용합니다. 개인 기록을 보거나 수정하려면 인터넷 연결과 로그인이 필요합니다. 서비스 워커는 연결 실패 안내 화면만 보관합니다.
