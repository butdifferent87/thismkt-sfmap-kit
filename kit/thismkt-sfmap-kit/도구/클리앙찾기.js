// 쓰는 법: osascript -l JavaScript 도구/클리앙찾기.js "검색어" "검색어" ...
// 클리앙 검색 결과에서 모두의공원(park)·아무거나질문(kin)·1인개발(cm_app) 글만 「글경로 | 검색어 | 제목」으로 보여 준다.
// 본문까지 검색돼 엉뚱한 글(정치 등)이 섞이니 제목으로 거른다. 맥 기본 프로그램만 쓴다.
const app = Application.currentApplication(); app.includeStandardAdditions = true;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36';
const q = s => "'" + String(s).replace(/'/g, "'\\''") + "'";
const get = u => app.doShellScript('curl -sL -A ' + q(UA) + ' ' + q(u), { alteringLineEndings: false });
function run(argv) {
  const seen = {}, out = [];
  for (const w of argv) {
    for (const po of [0, 1]) {
      let h = '';
      try { h = get('https://www.clien.net/service/search?q=' + encodeURIComponent(w) + '&sort=recency&p=' + po + '&boardCd=&isBoard=false'); } catch (e) { out.push('막힘: ' + w); break; }
      const re = /href="(\/service\/board\/([a-z_]+)\/(\d+))[^"]*"[^>]*>\s*(?:<[^>]+>\s*)*([^<]{5,120})/g;
      let m;
      while ((m = re.exec(h))) {
        if (['park', 'kin', 'cm_app'].includes(m[2]) && !seen[m[1]]) { seen[m[1]] = 1; out.push(m[2] + '/' + m[3] + ' | ' + w + ' | ' + m[4].trim()); }
      }
      delay(1.5);
    }
  }
  return out.join('\n') || '찾은 글 없음';
}
