# Google Apps Script 웹앱 배포 방법 (5단계)

1. Google 드라이브에서 **새로 만들기 → 더보기 → Google Apps Script**를 엽니다 (`https://script.google.com`).
2. 기본 `Code.gs` 내용을 지우고 이 폴더의 `Code.gs` 내용을 붙여넣습니다.
3. 왼쪽 파일 목록 옆 `+` 버튼 → **HTML**을 선택해 파일 이름을 `Index`로 만들고 `Index.html` 내용을 그대로 붙여넣습니다.
4. 우측 상단 **배포 → 새 배포 → 유형: 웹 앱** 선택 후, 액세스 권한을 **모든 사용자**로 설정하고 배포합니다.
5. 발급된 웹 앱 URL로 바로 게임을 공유·플레이할 수 있으며, 로컬(`G:\내 드라이브\Inkbound_소설로그라이크\index.html`) 상단의 `온라인 연동 설정`에 해당 URL을 입력해도 구글 시트 도서관·드라이브 자동 백업과 연결됩니다.
6. *(선택 사항 — AI 단편소설 서버 프록시)* Google Apps Script 편집기 **프로젝트 설정 → 스크립트 속성**에 속성 이름 `GEMINI_API_KEY`와 본인 Gemini API 키를 등록하면, 방문자가 브라우저에 별도 키를 입력하지 않아도 `Google Apps Script 서버 연동`으로 바로 AI 단편소설 각색을 이용할 수 있습니다.
