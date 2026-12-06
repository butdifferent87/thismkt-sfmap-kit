// 쓰는 법: osascript -l JavaScript 도구/지도만들기.js <주제-이름>      (이 폴더 맨 위에서 실행)
// 지도/카드-<주제-이름>.md + 인용/<주제-이름>.md + 원문 파일로 지도/성실지.html의 DATA(DATA-START~DATA-END 사이)만 다시 채운다.
// - 겉모양은 늘 .claude/skills/fuyu-sfmap-kit-map-page/틀.html을 쓰고, 기존 지도에서는 DATA만 이어받는다(지도 파일이 없으면 새로 만든다).
// - 인용마다 출처(원문 파일·원래 주소)를 붙이고, 이 지도에 쓰인 원문 본문을 지도 안에 같이 넣는다(「원문 보기」용). 뺀글은 넣지 않는다.
// - 제목은 진행상황.md 「정한 값」의 「지도 제목」, 손님은 「조사할 손님」, 새 주제 자리는 「새 주제 넣는 곳」을 따른다.
// - 같은 이름의 주제가 이미 있으면 그 자리에서 바꿔 끼운다. 다른 주제는 그대로 둔다.
// 맥 기본 프로그램(osascript)만 쓴다.
ObjC.import('Foundation');
const FM = $.NSFileManager.defaultManager;
const CWD = FM.currentDirectoryPath.js;
const abs = p => p.startsWith('/') ? p : CWD + '/' + p;
const read = p => { const s = $.NSString.stringWithContentsOfFileEncodingError(abs(p), $.NSUTF8StringEncoding, null); return s.isNil() ? null : s.js; };
const write = (p, t) => $(t).writeToFileAtomicallyEncodingError(abs(p), true, $.NSUTF8StringEncoding, null);
const exists = p => FM.fileExistsAtPath(abs(p));
const norm = s => s.replace(/\s+/g, '');
const pad = n => String(n).padStart(2, '0');

function front(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  const meta = {};
  if (m) m[1].split('\n').forEach(l => { const i = l.indexOf(':'); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
  return { meta, body: m ? raw.slice(m[0].length).replace(/^\n+/, '') : raw };
}
function field(text, name) { const m = text.match(new RegExp('^- ' + name + ':\\s*(.*)$', 'm')); return m ? m[1].trim() : ''; }

function run(argv) {
  const topic = (argv[0] || '').trim();
  if (!topic) return '쓰는 법: osascript -l JavaScript 도구/지도만들기.js <주제-이름>';
  const out = [], warn = [];
  const prog = read('진행상황.md') || '';
  const cardRaw = read('지도/카드-' + topic + '.md'); if (cardRaw === null) return '카드 파일이 없어요: 지도/카드-' + topic + '.md';
  const qRaw = read('인용/' + topic + '.md'); if (qRaw === null) return '인용 파일이 없어요: 인용/' + topic + '.md';

  // 인용 파일 읽기
  const Q = {};
  qRaw.split(/\n(?=### Q\d+)/).filter(b => /^### Q\d+/.test(b)).forEach(b => {
    const id = b.match(/^### (Q\d+)/)[1];
    const text = b.split('\n').filter(l => l.startsWith('>')).map(l => l.replace(/^>\s?/, '')).join('\n').trim();
    let who = field(b, '누가'); if (who === '모름') who = '';
    const srcLine = field(b, '출처');
    const src = (srcLine.match(/^(원문\/[^·]+?\.md)/) || [])[1] || '';
    const where = srcLine.includes('·') ? srcLine.slice(srcLine.indexOf('·') + 1).trim() : '';
    const ko = field(b, '우리말 뜻');
    Q[id] = { text: ko ? text + ' (우리말: ' + ko + ')' : text, raw: text, who, src: src.trim(), where };
  });

  // 원문 파일
  const SRC = {};
  const used = new Set();
  const qo = id => {
    const x = Q[id]; if (!x) { warn.push('카드에 있는 ' + id + '가 인용 파일에 없어요'); return null; }
    const o = { text: x.text, who: x.who };
    if (x.src) {
      if (!(x.src in SRC)) {
        const raw = read(x.src);
        if (raw === null) { SRC[x.src] = null; warn.push(id + ' 출처 파일이 없어요: ' + x.src); }
        else { const f = front(raw); SRC[x.src] = { site: f.meta['사이트'] || '', title: f.meta['제목'] || '', url: f.meta['주소'] || '', posted: f.meta['글 쓴 날'] || '', body: f.body }; }
      }
      const s = SRC[x.src];
      if (s) {
        o.src = x.src; if (x.where) o.where = x.where; if (s.url) o.url = s.url; used.add(x.src);
        const miss = x.raw.split('…').map(norm).filter(p => p && !norm(s.body).includes(p));
        if (miss.length) warn.push(id + ' 문장을 원문에서 못 찾았어요(인용확인.js로 먼저 확인하세요)');
      }
    } else warn.push(id + ' 출처가 안 적혔어요');
    return o;
  };
  const ids = s => (s.match(/Q\d+/g) || []);

  // 카드 읽기
  const sec = name => { const m = cardRaw.match(new RegExp('^## ' + name + '\\s*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))', 'm')); return m ? m[1].split('\n').filter(l => /^- /.test(l)).map(l => l.slice(2).trim()) : []; };
  const T = { name: topic.replace(/-/g, ' '), summary: (cardRaw.match(/^한 줄 요약:\s*(.*)$/m) || [])[1] || '' };
  T.count_sources = 0;
  try { const list = FM.contentsOfDirectoryAtPathError(abs('원문/' + topic), null).js.map(x => x.js); T.count_sources = list.filter(f => f.endsWith('.md')).length; } catch (e) {}
  T.count_quotes = Object.keys(Q).length;
  T.pains = sec('고통').map(l => { const i = l.lastIndexOf('/'); return { title: l.slice(0, i < 0 ? l.length : i).replace(/^제목:\s*/, '').trim(), quotes: ids(i < 0 ? '' : l.slice(i)).map(qo).filter(Boolean) }; });
  T.fails = sec('해 봤다 안 된 방법').map(l => {
    const tried = (l.match(/해 본 것:\s*(.*?)\s*\/\s*결과:/) || [])[1] || '';
    const result = (l.match(/결과:\s*(.*?)\s*\/\s*Q\d+/) || [])[1] || '';
    const id = ids(l).pop(); return { tried, result, quote: id ? qo(id) : null };
  });
  T.scenes = sec('바라는 장면').map(l => { const p = l.split('→'); return p.length > 1 ? { before: qo(ids(p[0])[0]), after: qo(ids(p[1])[0]) } : { after: qo(ids(l)[0]) }; }).filter(s => s.after);
  T.words = sec('손님이 쓰는 말').map(l => l.replace(/\s*\((Q\d+[,\s]*)+\)\s*$/, '').trim()).filter(Boolean);
  T.notes = sec('정리');

  // 지도 파일
  // 겉모양은 늘 키트의 틀.html을 쓰고(틀이 나아지면 지도도 같이 나아진다), 내용(DATA)만 기존 지도에서 이어받는다.
  const MAP = '지도/성실지.html';
  const RE = /\/\* DATA-START \*\/([\s\S]*?)\/\* DATA-END \*\//;
  const html = read('.claude/skills/fuyu-sfmap-kit-map-page/틀.html'); if (html === null) return '틀 파일을 못 찾았어요: .claude/skills/fuyu-sfmap-kit-map-page/틀.html';
  const m = html.match(RE); if (!m) return '틀 파일에서 DATA-START/DATA-END를 못 찾았어요';
  const old = read(MAP);
  let D;
  if (old === null) {
    FM.createDirectoryAtPathWithIntermediateDirectoriesAttributesError(abs('지도'), true, $(), null);
    D = JSON.parse(m[1].replace(/\/\*[^*]*\*\//g, ''));
    out.push('지도 파일이 없어서 새로 만들었어요.');
  } else {
    const om = old.match(RE); if (!om) return '지도 파일에서 DATA-START/DATA-END를 못 찾았어요';
    try { D = JSON.parse(om[1]); } catch (e) { return '지도 파일의 DATA가 깨져 있어요: ' + e.message; }
  }
  D.topics = D.topics || [];
  const k = D.topics.findIndex(t => t.name === T.name);
  if (k >= 0) D.topics[k] = T;
  else if (/맨 앞/.test(field(prog, '새 주제 넣는 곳'))) D.topics.unshift(T);
  else D.topics.push(T);
  const title = field(prog, '지도 제목'); if (title && !title.includes('<')) D.title = title;
  const cust = field(prog, '조사할 손님'); if (cust && !D.customer) D.customer = cust;
  const now = new Date(); D.updated = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes());
  // 원문: 이번 주제에 쓴 것 + 다른 주제가 이미 쓰던 것만 남긴다
  const keep = new Set();
  const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.src) keep.add(o.src); Object.keys(o).forEach(x => walk(o[x])); } };
  walk(D.topics);
  const sources = {};
  keep.forEach(s => { if (SRC[s]) sources[s] = SRC[s]; else if (D.sources && D.sources[s]) sources[s] = D.sources[s]; });
  D.sources = sources;

  // 페이지가 깨지지 않게: </ 와 /* */ 를 JSON 안에서 이스케이프(읽을 때 원래 글자로 돌아온다)
  const json = JSON.stringify(D, null, 1).replace(/<\//g, '<\\/').replace(/\/\*/g, '\\/*').replace(/\*\//g, '*\\/');
  const outHtml = html.slice(0, m.index) + '/* DATA-START */\n' + json + '\n/* DATA-END */' + html.slice(m.index + m[0].length);
  write(MAP, outHtml);
  // 다시 읽어서 확인
  const chk = read(MAP).match(/\/\* DATA-START \*\/([\s\S]*?)\/\* DATA-END \*\//);
  try { JSON.parse(chk[1]); } catch (e) { return '저장 뒤 DATA 확인에 실패했어요: ' + e.message; }
  out.push('「' + T.name + '」 주제를 지도에 넣었어요. 고통 ' + T.pains.length + ' · 해 봤다 안 된 방법 ' + T.fails.length + ' · 바라는 장면 ' + T.scenes.length + ' · 손님이 쓰는 말 ' + T.words.length + ' · 원문 ' + used.size + '개를 지도 안에 넣음.');
  if (warn.length) out.push('확인할 것 ' + warn.length + '개:', ...warn.map(w => '- ' + w));
  return out.join('\n');
}
