// 쓰는 법: osascript -l JavaScript 도구/클리앙받기.js <원문/주제-이름 폴더> <게시판/글번호>...   예: park/18352485 kin/19127461
// 클리앙 글 본문과 댓글 전부를 「원문 파일」 형식(클리앙-<글번호>.md)으로 저장한다. 맥 기본 프로그램만 쓴다.
// 닉네임·아이디는 저장하지 않고, 본문·댓글 속에 그 닉네임이 나오면(「○○님」 호칭 등) [삭제]로 바꾼다.
ObjC.import('Foundation');
const app = Application.currentApplication(); app.includeStandardAdditions = true;
const FM = $.NSFileManager.defaultManager;
const abs = p => p.startsWith('/') ? p : FM.currentDirectoryPath.js + '/' + p;
const write = (p, t) => $(t).writeToFileAtomicallyEncodingError(abs(p), true, $.NSUTF8StringEncoding, null);
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36';
const q = s => "'" + String(s).replace(/'/g, "'\\''") + "'";
const ent = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const unesc = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (a, e) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ent[e.toLowerCase()] ?? a));
let NAMES = [];
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const txt = s => { s = s.replace(/<br\s*\/?>|<\/p>|<\/div>/gi, '\n').replace(/<[^>]+>/g, ''); s = unesc(s); s = s.split('\n').map(l => l.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim().replace(/@[^\s]+/g, '[삭제]'); NAMES.forEach(n => { s = s.replace(new RegExp(esc(n), 'g'), '[삭제]'); }); return s; };
const pad = n => String(n).padStart(2, '0');
function run(argv) {
  if (argv.length < 2) return '쓰는 법: osascript -l JavaScript 도구/클리앙받기.js <원문/주제-이름 폴더> <게시판/글번호>...';
  const out = argv[0].replace(/\/$/, ''); const log = [];
  FM.createDirectoryAtPathWithIntermediateDirectoriesAttributesError(abs(out), true, $(), null);
  for (const path of argv.slice(1)) {
    const [board, no] = path.replace(/^\/|\/$/g, '').split('/').slice(-2);
    const f = out + '/클리앙-' + no + '.md';
    if (FM.fileExistsAtPath(abs(f))) { log.push('이미 있음 ' + no); continue; }
    const url = 'https://www.clien.net/service/board/' + board + '/' + no;
    let h = ''; try { h = app.doShellScript('curl -sL -A ' + q(UA) + ' ' + q(url), { alteringLineEndings: false }); } catch (e) { log.push('막힘 ' + no); continue; }
    const t = h.match(/class="post_subject"[^>]*>\s*<span>([\s\S]*?)<\/span>/);
    const d = h.match(/view_count date">[\s\S]*?(\d{4}-\d{2}-\d{2})/);
    const a = h.indexOf('post_article'); const b = h.indexOf('</article>', a);
    if (a < 0) { log.push('본문 없음 ' + no); continue; }
    const nm = new Set(); let mm; const reN = /<span class="nickname">[\s\S]*?(?:title="([^"]+)"|alt="([^"]+)")/g; while ((mm = reN.exec(h))) nm.add(unesc(mm[1] || mm[2]).trim());
    const reA = /data-author-id="([^"]+)"/g; while ((mm = reA.exec(h))) nm.add(mm[1]);
    NAMES = [...nm].filter(n => n.length >= 2).sort((x, y) => y.length - x.length);
    const body = txt(h.slice(h.indexOf('>', a) + 1, b));
    const rows = []; let n = 0, sub = 0;
    h.split('<div class="comment_row').slice(1).forEach(blk => {
      const cls = blk.slice(0, blk.indexOf('"'));
      const cv = blk.match(/<div class="comment_view"[^>]*>([\s\S]*?)<input type="hidden"/);
      if (!cv) return;
      const tm = blk.match(/(\d{4}-\d{2}-\d{2}) \d{2}:\d{2}:\d{2}/);
      let num; if (cls.split(/\s+/).includes('re')) { sub++; num = n + '-' + sub; } else { n++; sub = 0; num = String(n); }
      rows.push('### ' + num + ' (' + (tm ? tm[1] : '모름') + (cls.includes('by-author') ? ' · 글쓴이' : '') + ')\n' + txt(cv[1]) + '\n');
    });
    const now = new Date();
    write(f, '---\n주소: ' + url + '\n사이트: 클리앙\n제목: ' + (t ? txt(t[1]) : '') + '\n글 쓴 날: ' + (d ? d[1] : '모름') +
      '\n모은 날: ' + now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + '\n댓글 수: ' + rows.length +
      '\n---\n\n## 원글\n' + body + '\n\n## 댓글\n' + rows.join('\n'));
    log.push('저장 ' + no + ' 댓글 ' + rows.length + '개 · ' + (t ? txt(t[1]).slice(0, 40) : ''));
    delay(1.5);
  }
  return log.join('\n');
}
