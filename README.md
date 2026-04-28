# 관광통역안내사 2026 면접 준비 앱

2026년 관광통역안내사 면접시험 대비 플래시카드 학습 웹 서비스입니다.

🌐 **Live**: https://sunheelee0917-glitch.github.io/Tour_Guide/

---

## 기능

- **6개 카테고리**: 한국 역사/문화 · 유네스코 세계유산 · 주요 관광지 · 관광 법규/정책 · 실전 상황 대응 · 관광학 기본 용어
- **플래시카드 학습**: 질문 → 정답 보기 → 알았어요 표시
- **모의 면접 모드**: 랜덤 8문항, 문항당 2분 타이머
- **한국어 / English 전환**: 헤더 토글 버튼
- **난이도 필터**: 쉬움 / 보통 / 어려움
- **키워드 검색**: 실시간 필터링
- **즐겨찾기**: 중요 문항 저장 (localStorage 영구 보존)
- **진도 추적**: 세션별 학습 현황 (sessionStorage)

### 키보드 단축키

| 키 | 동작 |
|----|------|
| `Space` | 정답 보기 / 다음 문제 |
| `←` / `→` | 이전 / 다음 |
| `K` | 현재 문항 완료 표시 |
| `Shift+D` | 에러 로그 디버그 패널 |

---

## 로컬 개발

`fetch()`는 `file://` URL에서 작동하지 않으므로 간단한 HTTP 서버가 필요합니다.

```bash
cd /path/to/test_0428
python3 -m http.server 8080
# → http://localhost:8080 에서 확인
```

---

## 문항 추가 방법

`data/questions/` 폴더의 해당 JSON 파일에 아래 형식으로 추가합니다:

```json
{
  "id": "hist-014",
  "q": {
    "ko": "한국어 질문",
    "en": "English question"
  },
  "a": {
    "ko": "한국어 답변",
    "en": "English answer"
  },
  "tags": ["키워드1", "keyword2"],
  "difficulty": "medium"
}
```

`difficulty` 값: `"easy"` | `"medium"` | `"hard"`

---

## GitHub Pages 배포

1. GitHub → 이 저장소 → **Settings** → **Pages**
2. Source: **Deploy from a branch**
3. Branch: **main** / Folder: **/ (root)**
4. Save → 몇 분 후 배포 완료

---

## 기술 스택

- Vanilla JavaScript (ES Modules)
- JSON data files
- CSS Custom Properties + 3D card flip animation
- 빌드 도구 없음 — GitHub Pages 직접 배포
