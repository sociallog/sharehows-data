# sharehows-data

ShareHows 페이지(101 등)가 읽는 **살아 있는 정보**를 한 시간마다 자동으로 갱신하는 저장소입니다.

- 결과 파일: https://raw.githubusercontent.com/sociallog/sharehows-data/data/live.json
- 갱신: GitHub Actions `refresh-live-data`, 20분마다 예약 (GitHub 예약 실행은 가끔 늦거나 건너뜀), 수동 실행도 가능
- `data` 브랜치는 매번 새로 덮어써서 커밋 1개만 남습니다.

## 들어 있는 정보
| 항목 | 출처 | 키 |
|---|---|---|
| 환율 (1,000원 = 달러·유로·엔·멕시코 페소 등) | Frankfurter (중앙은행 기준환율) | 필요 없음 |
| 서울 지금 날씨 | 기상청 초단기실황 | `DATA_GO_KR_KEY` |
| 서울 미세먼지 평균 | 에어코리아 | `DATA_GO_KR_KEY` |

## 키 넣는 법
공공데이터포털 키는 **Settings → Secrets and variables → Actions → New repository secret** 에 이름 `DATA_GO_KR_KEY` 로 넣습니다.
키는 이 저장소 코드나 결과 파일에 절대 쓰지 않습니다.

## 사람별빛 별 명부 (`gyeot/stars.json`)
- 별 글(/gyeot/<slug>/)마다 SNS 게시물 주소, 공감(좋아요 합)·보인 횟수 합, 기준일, 아래 참여 칸 설정을 한 줄씩 담습니다.
- 테마(sharehows-theme `partials/sh/gyeot-engage.hbs`)가 `https://raw.githubusercontent.com/sociallog/sharehows-data/main/gyeot/stars.json` 을 읽어 모든 별 글에 공감 줄과 참여 칸을 자동으로 붙입니다. 숫자가 없으면 그 줄은 숨깁니다.
- 새 별 글을 올리면 여기에 한 줄 추가합니다. 숫자는 매주 월요일에 메트리쿨(페북·인스타)과 스레드 숫자로 갱신합니다.
- 공개 저장소이므로 이미 공개된 게시물 주소와 숫자만 넣습니다. 초안·미공개 정보는 넣지 않습니다.

## 첫 화면 '방금 올라온 영상' (`yt-latest.json`)
- `scripts/channels-youtube.mjs`가 쉐하 유튜브 채널(쉐어하우스·ShareHows EN·How To Seoul·사람 별빛·틈나행·대처법) 공개 RSS에서 채널마다 최신 8편을 모아 `data` 브랜치 `yt-latest.json`으로 씁니다. 키 없음, 20분마다.
- sharehows.com 첫 화면(sharehows-theme `partials/sh/portal-videos.hbs`)이 읽습니다. 채널을 더하거나 빼려면 스크립트의 `CH`에 한 줄.
