// 쓰는 법: osascript -l JavaScript 도구/인용확인.js 인용/<주제-이름>.md
// 인용 파일의 「> 문장」이 「- 출처:」에 적힌 원문 파일에 글자 그대로 있는지 확인한다(띄어쓰기·줄바꿈은 무시, …로 자른 조각은 조각마다).
// 원문 파일에 @아이디나 「○○님」 호칭(닉네임일 수 있음)이 남아 있는지도 같이 본다. 읽기만 하고 아무것도 고치지 않는다. 맥 기본 프로그램만 쓴다.
ObjC.import('Foundation');
const FM = $.NSFileManager.defaultManager;
const abs = p => p.startsWith('/') ? p : FM.currentDirectoryPath.js + '/' + p;
const read = p => { const s = $.NSString.stringWithContentsOfFileEncodingError(abs(p), $.NSUTF8StringEncoding, null); return s.isNil() ? null : s.js; };
const norm = s => s.replace(/\s+/g, '');
function run(argv) {
  if (!argv[0]) return '쓰는 법: osascript -l JavaScript 도구/인용확인.js 인용/<주제-이름>.md';
  const doc = read(argv[0]); if (doc === null) return '인용 파일을 못 읽었어요: ' + argv[0];
  const blocks = doc.split(/\n(?=### Q\d+)/).filter(b => /^### Q\d+/.test(b));
  const bad = [], cache = {}, nickFiles = {};
  blocks.forEach(b => {
    const id = b.match(/^### (Q\d+)/)[1];
    const text = b.split('\n').filter(l => l.startsWith('>')).map(l => l.replace(/^>\s?/, '')).join(' ').trim();
    const src = (b.match(/- 출처:\s*([^·\n]+?\.md)/) || [])[1];
    if (!text) { bad.push(id + ' 인용 문장(> 줄)이 없음'); return; }
    if (!src) { bad.push(id + ' 출처 파일이 안 적힘'); return; }
    if (!(src in cache)) { const s = read(src.trim()); cache[src] = s === null ? null : norm(s); if (s) { const body = s.replace(/^---[\s\S]*?---/, ''); const hits = (body.match(/@[A-Za-z0-9_.가-힣-]{2,}|(^|\n)\s*[^\s\[\]~!,.?]{2,15}님(?=[\s~!,.?]|$)/g) || []).map(x => x.trim()).filter(x => !/(선생|원장|강사|대표|회원|여러분|고객|사장|작가|교수|코치)님$/.test(x)); if (hits.length) nickFiles[src.trim()] = hits.slice(0, 3).join(' '); } }
    if (cache[src] === null) { bad.push(id + ' 출처 파일이 없음: ' + src.trim()); return; }
    const miss = text.split('…').map(norm).filter(p => p && !cache[src].includes(p));
    if (miss.length) bad.push(id + ' 원문에서 못 찾음: ' + miss[0].slice(0, 30));
  });
  const out = ['인용 ' + blocks.length + '개 중 ' + (blocks.length - bad.length) + '개를 원문에서 확인했어요.'];
  if (bad.length) out.push('확인 안 된 것 ' + bad.length + '개 (고치지 말고 빼야 해요):', ...bad.map(x => '- ' + x));
  const nf = Object.keys(nickFiles); if (nf.length) out.push('닉네임일 수 있는 말이 남은 원문 파일(읽어 보고 닉네임이면 [삭제]로): ' + nf.map(f => f + ' (' + nickFiles[f] + ')').join(', '));
  return out.join('\n');
}
