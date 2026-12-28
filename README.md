# 문해와 사유

블루톤의 1인 학원 관리 사이트입니다. 기존 개인용 화면·서버 기능·앱 배포 파일을 제거하고 새로운 학원 전용 앱으로 대체했습니다.

- 스케줄: 월간 달력, 날짜별 일정, 강좌별 반복 수업, 별도 일정 등록·편집·삭제
- 강좌: 예비초5 논리반, 예비초6 독해반, 비문학 과학, 문법 기초, 모의UN. 요일·시작·종료 시간 편집과 연결 학생 목록
- 학생 관리: 학부모 연락처, 날짜·강좌별 출석/과제/시험/점수, 피드백 기록·복사·전달 여부, 원본 첨삭 파일, 도서 대여·반납
- 공지사항: 공지, 결제 요청, 질문 작성·검색·수정·완료 처리와 강좌·학생 연결
- 계정별 저장, 명시적 기기 저장, 첨부를 포함한 백업·복원

수업 요일과 시간은 제공되지 않아 미정 상태입니다. 강좌를 열고 시간표 편집을 누르면 달력에 반영됩니다. 학생과 게시글은 빈 상태로 시작합니다.

## 운영

정식 사이트: https://aiderdear-1bbca.web.app

기존 Vercel 주소는 정식 사이트로 이동합니다. Vercel Hobby의 개인·비상업용 제한 때문에 학원 사이트 자체는 Firebase Hosting Spark에 배포합니다. Firebase 프로젝트의 결제 계정이 미연결임을 확인했으며, 결제 연결이나 요금제 변경은 하지 않았습니다.

파일당 5MiB, 첨삭 보관 총 80MiB 제한. 유료 Cloud Storage/Functions/AI/문자발송/결제 API/자동 폴링은 사용하지 않습니다. 실제 무료 한도 초과 시 기능 제한이 발생할 수 있습니다. 80MiB는 앱 내부 제한으로 제공업체 무료 한도와는 다릅니다. 자료는 수시로 백업하십시오.

Google 로그인은 확인된 원장 계정에만 허용됩니다. Firestore 규칙도 동일하게 검증하며 기존 개인용 데이터 경로는 차단됩니다. 기존 DB 기록은 새 학원 데이터로 가져오지 않습니다. 과거 원격 데이터의 물리적 삭제는 이 코드 배포에 포함되지 않습니다.

학부모 피드백과 결제 요청은 원장님이 작성하고 복사해 직접 전달합니다. 학부모 공개 포털이나 실제 과금·문자 자동 발송은 없습니다.

## 실행과 배포

```sh
npm run check
npm test
npm run build
firebase deploy --only hosting,firestore:rules --project aiderdear-1bbca --account qhals5060@gmail.com --non-interactive
```

의존성이나 빌드용 클라우드 서비스 없이 8개 정적 파일을 생성합니다. Firebase JS SDK 11.10.0은 Google CDN에서 가져옵니다. 인증값과 서비스 계정은 저장소에 포함하지 않습니다.

공식 한도: https://firebase.google.com/docs/hosting/usage-quotas-pricing · https://firebase.google.com/docs/firestore/pricing
