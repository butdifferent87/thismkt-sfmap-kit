// 쓰는 법: osascript -l JavaScript 도구/유튜브댓글.js <원문/주제-이름 폴더> <yt-dlp가 만든 .info.json>...
// yt-dlp --skip-download --write-comments --write-info-json 결과를 「원문 파일」 형식(유튜브-<영상ID>.md)으로 옮긴다.
// 맥에 기본으로 들어 있는 프로그램(osascript)만 쓴다. 따로 설치할 것 없음.
// 가리는 것: @아이디, 댓글 쓴 사람 아이디, 댓글 맨 앞 「○○님」 호칭, 영상 설명 속 주소·메일. 댓글 날짜는 유튜브가 「2년 전」처럼만 알려 줘서 「약 YYYY년」으로 적는다.
ObjC.import('Foundation');
const FM = $.NSFileManager.defaultManager;
const abs = p => p.startsWith('/') ? p : FM.currentDirectoryPath.js + '/' + p;
const read = p => { const s = $.NSString.stringWithContentsOfFileEncodingError(abs(p), $.NSUTF8StringEncoding, null); if (s.isNil()) throw new Error('못 읽음: ' + p); return s.js; };
const write = (p, t) => $(t).writeToFileAtomicallyEncodingError(abs(p), true, $.NSUTF8StringEncoding, null);
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const KEEP = ['선생', '원장', '강사', '쌤', '대표', '언니', '오빠', '누나', '형', '회원', '여러분', '고객', '사장', '부장', '과장', '팀장', '작가', '교수', '코치'];
let NAMES = [];
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const nick = t => {
  t = t.trim().replace(/@[^\s]+/g, '[삭제]');
  NAMES.forEach(n => { t = t.replace(new RegExp(esc(n), 'g'), '[삭제]'); });
  return t.replace(/(^|\n)\s*([^\s~!,.?♡♥\[\]]{1,15})님(?=[\s~!,.?♡♥^]|$)/g, (a, p, w) => KEEP.some(k => w.endsWith(k)) ? a : p + '[삭제]님');
};
const clean = t => nick(t).replace(/https?:\/\/\S+/g, '[삭제]').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[삭제]').replace(/(instagram|insta|인스타|카톡|kakao|문의|메일|mail|e-mail)\s*[:：]?\s*\S+/gi, '$1 [삭제]');
function run(argv) {
  if (argv.length < 2) return '쓰는 법: osascript -l JavaScript 도구/유튜브댓글.js <원문/주제-이름 폴더> <.info.json>...';
  const out = argv[0].replace(/\/$/, '');
  FM.createDirectoryAtPathWithIntermediateDirectoriesAttributesError(abs(out), true, $(), null);
  const log = [];
  for (const f of argv.slice(1)) {
    let j; try { j = JSON.parse(read(f)); } catch (e) { log.push('못 읽음 ' + f); continue; }
    const o = out + '/유튜브-' + j.id + '.md';
    if (FM.fileExistsAtPath(abs(o))) { log.push('이미 있음 ' + j.id); continue; }
    const cs = j.comments || [];
    if (!cs.length) { log.push('댓글 없음 ' + j.id); continue; }
    const top = cs.filter(c => c.parent === 'root'), kids = {};
    cs.forEach(c => { if (c.parent !== 'root') (kids[c.parent] = kids[c.parent] || []).push(c); });
    NAMES = [...new Set(cs.map(c => (c.author || '').replace(/^@/, '')).filter(n => n.length >= 3))];
    const d = c => c.timestamp ? '약 ' + new Date(c.timestamp * 1000).getFullYear() + '년' : '모름';
    const tag = c => c.author_is_uploader ? ' · 채널 주인' : '';
    // 채널 주인 답글은 댓글 쓴 사람 이름(실명일 수 있음)으로 시작하는 일이 많아 맨 앞 「…님」까지 가린다.
    const body = c => { const t = nick(c.text); return c.author_is_uploader ? t.replace(/^[^\n]{1,25}?님(?=[\s~!,.?♡♥^]|[^\s가-힣A-Za-z0-9]|$)/, m => KEEP.some(k => m.slice(0, -1).endsWith(k)) ? m : '[삭제]님') : t; };
    const lines = [];
    top.forEach((c, i) => {
      lines.push('### ' + (i + 1) + ' (' + d(c) + tag(c) + ' · 좋아요 ' + (c.like_count || 0) + ')\n' + body(c) + '\n');
      (kids[c.id] || []).forEach((r, k) => lines.push('### ' + (i + 1) + '-' + (k + 1) + ' (' + d(r) + tag(r) + ' · 좋아요 ' + (r.like_count || 0) + ')\n' + body(r) + '\n'));
    });
    const ud = j.upload_date || '';
    const posted = ud.length === 8 ? ud.slice(0, 4) + '-' + ud.slice(4, 6) + '-' + ud.slice(6) : '모름';
    const desc = clean((j.description || '').slice(0, 600));
    write(o, '---\n주소: https://www.youtube.com/watch?v=' + j.id + '\n사이트: 유튜브\n제목: ' + j.title + '\n채널: ' + (j.channel || '') +
      '\n글 쓴 날: ' + posted + '\n모은 날: ' + ymd(new Date()) + '\n댓글 수: ' + cs.length + '\n---\n\n## 원글\n(영상) ' + j.title + ' — ' + (j.channel || '') +
      '\n\n' + desc + '\n\n## 댓글\n' + lines.join('\n'));
    log.push('저장 ' + j.id + ' 댓글 ' + cs.length + '개 · ' + j.title.slice(0, 40));
  }
  return log.join('\n');
}
