/* Trạm học: bộ soạn code nhẹ, không cần thư viện ngoài.
   Giữ nguyên <textarea> gốc (mọi phím tắt sẵn có như Tab, tự thụt dòng, Ctrl+Enter vẫn chạy), đặt sau nó một lớp <pre>
   tô màu cú pháp, thêm cột số dòng, và hiện lỗi khi đang gõ (gạch đỏ dưới chỗ sai, chấm đỏ ở cột số dòng, danh sách lỗi).
   Dùng:
     const ed = CodeEditor.mount(textarea, { lang: 'cpp', lint: code => fetch(...).then(r => r.json()) });
     ed.setLang('python'); ed.refresh(); ed.setDiagnostics([...]); ed.destroy();
   lint(code) trả về Promise<{ ok, diagnostics: [{ line, col, severity, message, hint }], error? }>. */
(function (root) {
  'use strict';

  // ---------- Tô màu ----------
  const KW = {
    cpp: 'alignas alignof and auto bool break case catch char class const constexpr const_cast continue decltype default delete do double dynamic_cast else enum explicit extern false float for friend goto if inline int long mutable namespace new noexcept not nullptr operator or private protected public register reinterpret_cast return short signed sizeof static static_assert static_cast struct switch template this throw true try typedef typename union unsigned using virtual void volatile while size_t',
    js: 'async await break case catch class const continue debugger default delete do else export extends false finally for function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while yield',
    ts: 'abstract as async await break case catch class const continue debugger declare default delete do else enum export extends false finally for from function if implements import in instanceof interface keyof let namespace new null of private protected public readonly return satisfies static super switch this throw true try type typeof undefined var void while yield',
    python: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield self',
    kotlin: 'abstract annotation as break by catch class companion const constructor continue crossinline data do else enum expect external false final finally for fun get if import in infix init inline inner interface internal is lateinit noinline null object open operator out override package private protected public reified return sealed set super suspend this throw true try typealias val value var vararg when where while',
  };
  const TYPES = {
    cpp: 'vector string map unordered_map set unordered_set queue priority_queue stack deque pair tuple ListNode TreeNode Solution int64_t uint64_t int32_t',
    js: 'Array Map Set Object String Number Math JSON Promise console ListNode TreeNode',
    ts: 'Array Map Set Object String Number Boolean Math JSON Promise Record Partial Pick Omit Required Readonly ReturnType Parameters Awaited React ReactNode any unknown never string number boolean object symbol bigint console',
    python: 'int str float bool list dict set tuple len range print ListNode TreeNode Optional List',
    kotlin: 'Int Long Double Float Boolean String Char Unit Any Nothing List MutableList Map MutableMap Set MutableSet Array IntArray Pair Triple println listOf mutableListOf mapOf mutableMapOf setOf',
  };
  const sets = {};
  Object.keys(KW).forEach(l => { sets[l] = { kw: new Set(KW[l].split(' ')), ty: new Set(TYPES[l].split(' ')) }; });
  sets.xml = { kw: new Set(), ty: new Set() };
  const ALIAS = { 'c++': 'cpp', c: 'cpp', javascript: 'js', jsx: 'js', typescript: 'ts', tsx: 'ts', py: 'python', kt: 'kotlin', xml: 'xml' };
  const normLang = l => { const s = String(l || '').toLowerCase(); return sets[ALIAS[s] || s] ? (ALIAS[s] || s) : 'js'; };

  const esc = s => s.replace(/[&<>]/g, c => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));

  function tokenizeXml(code) {
    const out = [];
    const n = code.length;
    let i = 0;
    const push = (k, s) => { if (s) out.push([k, s]); };
    while (i < n) {
      if (code.startsWith('<!--', i)) {
        let j = code.indexOf('-->', i + 4); j = j < 0 ? n : j + 3;
        push('com', code.slice(i, j)); i = j; continue;
      }
      if (code.startsWith('<?', i)) {
        let j = code.indexOf('?>', i + 2); j = j < 0 ? n : j + 2;
        push('pre', code.slice(i, j)); i = j; continue;
      }
      if (code[i] === '<') {
        let j = i + 1;
        if (code[j] === '/') j++;
        push('txt', code.slice(i, j)); i = j;
        let nameEnd = i;
        while (nameEnd < n && /[\w:.-]/.test(code[nameEnd])) nameEnd++;
        if (nameEnd > i) { push('kw', code.slice(i, nameEnd)); i = nameEnd; }
        while (i < n && code[i] !== '>') {
          if (/\s/.test(code[i])) {
            let ws = i + 1; while (ws < n && /\s/.test(code[ws])) ws++;
            push('txt', code.slice(i, ws)); i = ws; continue;
          }
          if (code[i] === '/' && code[i + 1] === '>') { push('txt', '/>'); i += 2; break; }
          if (code[i] === '"' || code[i] === "'") {
            const q = code[i]; let sEnd = i + 1;
            while (sEnd < n && code[sEnd] !== q) sEnd++;
            sEnd = Math.min(n, sEnd + 1);
            push('str', code.slice(i, sEnd)); i = sEnd; continue;
          }
          if (/[\w:.-]/.test(code[i])) {
            let aEnd = i + 1; while (aEnd < n && /[\w:.-]/.test(code[aEnd])) aEnd++;
            push('ty', code.slice(i, aEnd)); i = aEnd; continue;
          }
          push('txt', code[i]); i++;
        }
        if (i < n && code[i] === '>') { push('txt', '>'); i++; }
        continue;
      }
      let next = code.indexOf('<', i);
      if (next < 0) next = n;
      push('txt', code.slice(i, next)); i = next;
    }
    return out;
  }

  // Tách code thành token [loại, chữ]. Loại: com, str, num, kw, ty, fn, pre (tiền xử lý C++ / annotation Kotlin / decorator Python), txt.
  function tokenize(code, lang) {
    lang = normLang(lang);
    if (lang === 'xml') return tokenizeXml(code);
    const out = [];
    const L = sets[lang];
    const n = code.length;
    let i = 0;
    const push = (k, s) => { if (s) out.push([k, s]); };
    const lineComment = lang === 'python' ? '#' : '//';
    while (i < n) {
      const c = code[i];
      const rest2 = code.substr(i, 2);
      // Chú thích
      if (code.startsWith(lineComment, i) && !(lang === 'cpp' && c === '#')) {
        let j = code.indexOf('\n', i); if (j < 0) j = n;
        push('com', code.slice(i, j)); i = j; continue;
      }
      if (lang !== 'python' && rest2 === '/*') {
        let j = code.indexOf('*/', i + 2); j = j < 0 ? n : j + 2;
        push('com', code.slice(i, j)); i = j; continue;
      }
      // Tiền xử lý C++ (#include …), annotation Kotlin (@…), decorator Python (@…)
      if (lang === 'cpp' && c === '#' && /(^|\n)[ \t]*$/.test(code.slice(Math.max(0, i - 80), i))) {
        let j = code.indexOf('\n', i); if (j < 0) j = n;
        push('pre', code.slice(i, j)); i = j; continue;
      }
      if ((lang === 'kotlin' || lang === 'python') && c === '@' && /[A-Za-z_]/.test(code[i + 1] || '')) {
        let j = i + 1; while (j < n && /[\w.]/.test(code[j])) j++;
        push('pre', code.slice(i, j)); i = j; continue;
      }
      // Chuỗi: """…""" / '''…''' (Python, Kotlin), `…` (JS), "…", '…'
      const tri = code.substr(i, 3);
      if ((tri === '"""' && (lang === 'python' || lang === 'kotlin')) || (tri === "'''" && lang === 'python')) {
        let j = code.indexOf(tri, i + 3); j = j < 0 ? n : j + 3;
        push('str', code.slice(i, j)); i = j; continue;
      }
      if (c === '"' || c === "'" || (c === '`' && (lang === 'js' || lang === 'ts'))) {
        let j = i + 1;
        while (j < n && code[j] !== c) {
          if (code[j] === '\\') j++;
          else if (code[j] === '\n' && c !== '`') break; // chuỗi chưa đóng: dừng ở cuối dòng
          j++;
        }
        j = Math.min(n, j + 1);
        push('str', code.slice(i, j)); i = j; continue;
      }
      // Số
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(code[i + 1] || ''))) {
        const m = code.slice(i).match(/^(0[xX][0-9a-fA-F_]+|0[bB][01_]+|[0-9][0-9_]*\.?[0-9_]*([eE][+-]?[0-9]+)?|\.[0-9]+)[a-zA-Z]*/);
        const s = m ? m[0] : c;
        push('num', s); i += s.length; continue;
      }
      // Từ
      if (/[A-Za-z_$]/.test(c)) {
        let j = i + 1; while (j < n && /[\w$]/.test(code[j])) j++;
        const w = code.slice(i, j);
        let k = 'txt';
        if (L.kw.has(w)) k = 'kw';
        else if (L.ty.has(w) || (lang !== 'python' && /^[A-Z][a-z0-9]/.test(w))) k = 'ty';
        else {
          let p = j; while (p < n && (code[p] === ' ' || code[p] === '\t')) p++;
          if (code[p] === '(') k = 'fn';
        }
        push(k, w); i = j; continue;
      }
      // Các ký tự khác: gom liên tiếp cho gọn
      let j = i + 1;
      while (j < n && !/[A-Za-z_$0-9"'`#@\/.]/.test(code[j])) j++;
      if (j === i + 1 && code[i] === '/' ) j = i + 1;
      push('txt', code.slice(i, j)); i = j;
    }
    return out;
  }

  // Dựng HTML tô màu, chèn gạch lỗi theo (dòng, cột) của diagnostics.
  function highlightHtml(code, lang, diags) {
    const toks = tokenize(code, lang);
    // vị trí lỗi -> khoảng ký tự [start, end) trong code
    const lineStarts = [0];
    for (let i = 0; i < code.length; i++) if (code[i] === '\n') lineStarts.push(i + 1);
    const marks = (diags || []).map(d => {
      const ls = lineStarts[Math.min(lineStarts.length - 1, Math.max(0, d.line - 1))];
      const le = d.line < lineStarts.length ? lineStarts[d.line] - 1 : code.length;
      let s = Math.min(le, ls + Math.max(0, (d.col || 1) - 1));
      let e = s;
      while (e < le && /[\w$]/.test(code[e])) e++;
      if (e === s) { // không có từ ở vị trí lỗi: gạch cả dòng (bỏ khoảng trắng đầu dòng)
        s = ls; while (s < le && /\s/.test(code[s])) s++;
        e = Math.max(s + 1, le);
      }
      return { s, e: Math.min(e, Math.max(le, s + 1)), sev: d.severity === 'warning' ? 'warn' : 'err' };
    });
    let pos = 0, html = '';
    toks.forEach(([k, text]) => {
      const start = pos, end = pos + text.length;
      // cắt token theo ranh giới các vùng lỗi
      const cuts = new Set([start, end]);
      marks.forEach(m => { if (m.s > start && m.s < end) cuts.add(m.s); if (m.e > start && m.e < end) cuts.add(m.e); });
      const pts = Array.from(cuts).sort((a, b) => a - b);
      for (let q = 0; q < pts.length - 1; q++) {
        const a = pts[q], b = pts[q + 1];
        const piece = esc(text.slice(a - start, b - start));
        const m = marks.find(mm => a >= mm.s && b <= mm.e);
        const inner = k === 'txt' ? piece : '<span class="ce-' + k + '">' + piece + '</span>';
        html += m ? '<span class="ce-' + m.sev + '">' + inner + '</span>' : inner;
      }
      pos = end;
    });
    return html + '\n'; // dòng trống cuối để lớp tô màu cao bằng textarea
  }

  // ---------- Giao diện ----------
  const CSS = `
.ce-wrap{position:relative;display:flex;border:1px solid var(--border,#d4d4d8);border-radius:var(--radius-sm,8px);background:var(--ce-bg,#fbfbfc);overflow:hidden;font-family:var(--mono,ui-monospace,Consolas,monospace);font-size:13.5px;line-height:1.55}
.ce-gutter{flex:0 0 auto;min-width:38px;padding:10px 6px 10px 4px;text-align:right;color:var(--ce-gut,#a1a1aa);background:var(--ce-gutbg,#f4f4f5);border-right:1px solid var(--border,#e4e4e7);user-select:none;overflow:hidden;white-space:pre}
.ce-gutter .ce-ln{display:block;position:relative;cursor:default}
.ce-gutter .ce-ln.err{color:#dc2626;font-weight:600}
.ce-gutter .ce-ln.warn{color:#d97706;font-weight:600}
.ce-gutter .ce-ln.err::before,.ce-gutter .ce-ln.warn::before{content:'';position:absolute;left:2px;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:currentColor}
.ce-body{position:relative;flex:1 1 auto;min-width:0}
.ce-body pre.ce-hl,.ce-body textarea.ce-ta{margin:0;padding:10px 12px;border:0;font:inherit;line-height:inherit;letter-spacing:normal;tab-size:4;white-space:pre;word-wrap:normal;overflow-wrap:normal}
.ce-body pre.ce-hl{position:absolute;inset:0;pointer-events:none;color:var(--ce-fg,#27272a);overflow:hidden}
.ce-body pre.ce-hl code{display:block;font:inherit;will-change:transform}
.ce-body textarea.ce-ta{position:relative;display:block;width:100%;min-height:260px;resize:vertical;background:transparent!important;color:transparent!important;caret-color:var(--ce-caret,#111);outline:none;overflow:auto;box-shadow:none!important}
.ce-body textarea.ce-ta::selection{background:rgba(59,130,246,.28);color:transparent}
.ce-kw{color:#7c3aed;font-weight:600}.ce-ty{color:#0e7490}.ce-fn{color:#2563eb}.ce-str{color:#15803d}.ce-num{color:#c2410c}.ce-com{color:#8a8f98;font-style:italic}.ce-pre{color:#be185d}
.ce-err{text-decoration:underline wavy #ef4444;text-decoration-skip-ink:none;text-underline-offset:3px;background:rgba(239,68,68,.08)}
.ce-warn{text-decoration:underline wavy #f59e0b;text-decoration-skip-ink:none;text-underline-offset:3px}
.ce-status{display:flex;align-items:center;gap:8px;margin-top:6px;font-size:12.5px;color:var(--muted,#71717a);min-height:18px}
.ce-status .ce-dot{width:8px;height:8px;border-radius:50%;background:#a1a1aa}
.ce-status.ok .ce-dot{background:#16a34a}.ce-status.bad .ce-dot{background:#dc2626}.ce-status.warn .ce-dot{background:#d97706}.ce-status.busy .ce-dot{background:#3b82f6;animation:ce-pulse 1s infinite}
@keyframes ce-pulse{50%{opacity:.35}}
.ce-diags{margin:6px 0 0;padding:0;list-style:none;font-size:12.5px;display:flex;flex-direction:column;gap:4px}
.ce-diags li{display:flex;gap:8px;align-items:baseline;padding:5px 8px;border-radius:6px;background:rgba(239,68,68,.07);cursor:pointer;color:var(--fg,#27272a)}
.ce-diags li.warn{background:rgba(245,158,11,.09)}
.ce-diags li b{font-family:var(--mono,monospace);white-space:nowrap;color:#dc2626}
.ce-diags li.warn b{color:#b45309}
.ce-diags li span.h{color:var(--muted,#71717a)}
:root[data-theme="dark"] .ce-wrap{--ce-bg:#16181d;--ce-fg:#e4e4e7;--ce-gut:#5c6370;--ce-gutbg:#1b1e24;--ce-caret:#f4f4f5}
:root[data-theme="dark"] .ce-kw{color:#c4b5fd}:root[data-theme="dark"] .ce-ty{color:#67e8f9}:root[data-theme="dark"] .ce-fn{color:#93c5fd}:root[data-theme="dark"] .ce-str{color:#86efac}:root[data-theme="dark"] .ce-num{color:#fdba74}:root[data-theme="dark"] .ce-com{color:#7b8190}:root[data-theme="dark"] .ce-pre{color:#f9a8d4}
:root[data-theme="dark"] .ce-diags li{color:#e4e4e7}`;
  function injectCss() {
    if (document.getElementById('ce-style')) return;
    const st = document.createElement('style');
    st.id = 'ce-style'; st.textContent = CSS;
    document.head.appendChild(st);
  }

  function mount(textarea, options) {
    if (!textarea || textarea.__ce) return textarea && textarea.__ce;
    injectCss();
    const opts = Object.assign({ lang: 'js', lint: null, lintDelay: 700, showList: true }, options || {});
    let lang = normLang(opts.lang);
    let diags = [];
    let lintTimer = null, lintSeq = 0, raf = 0;

    const wrap = document.createElement('div'); wrap.className = 'ce-wrap';
    const gutter = document.createElement('div'); gutter.className = 'ce-gutter'; gutter.setAttribute('aria-hidden', 'true');
    const body = document.createElement('div'); body.className = 'ce-body';
    const pre = document.createElement('pre'); pre.className = 'ce-hl'; pre.setAttribute('aria-hidden', 'true');
    const codeEl = document.createElement('code'); pre.appendChild(codeEl);
    const status = document.createElement('div'); status.className = 'ce-status';
    status.innerHTML = '<span class="ce-dot"></span><span class="ce-msg"></span>';
    const list = document.createElement('ul'); list.className = 'ce-diags';

    textarea.parentNode.insertBefore(wrap, textarea);
    body.appendChild(pre); body.appendChild(textarea);
    wrap.appendChild(gutter); wrap.appendChild(body);
    wrap.parentNode.insertBefore(status, wrap.nextSibling);
    status.parentNode.insertBefore(list, status.nextSibling);
    textarea.classList.add('ce-ta');
    textarea.setAttribute('wrap', 'off');
    textarea.setAttribute('spellcheck', 'false');
    textarea.setAttribute('autocapitalize', 'off');
    textarea.setAttribute('autocomplete', 'off');

    function render() {
      raf = 0;
      const code = textarea.value;
      codeEl.innerHTML = highlightHtml(code, lang, diags);
      const lines = code.split('\n').length;
      const byLine = {};
      diags.forEach(d => { const cur = byLine[d.line]; if (!cur || d.severity === 'error') byLine[d.line] = d; });
      let g = '';
      for (let i = 1; i <= lines; i++) {
        const d = byLine[i];
        g += d ? '<span class="ce-ln ' + (d.severity === 'warning' ? 'warn' : 'err') + '" title="' + esc((d.message || '') + (d.hint ? ' — ' + d.hint : '')).replace(/"/g, '&quot;') + '">' + i + '</span>'
          : '<span class="ce-ln">' + i + '</span>';
      }
      gutter.innerHTML = g;
      syncScroll();
    }
    function schedule() { if (!raf) raf = requestAnimationFrame(render); }
    // Cột số dòng phải cao đúng bằng ô gõ: nếu để nó cao theo số dòng thì cả khung bị kéo dài, phần code dưới
    // không bấm được và khi cuộn chữ trượt đi còn số dòng đứng yên (code bị khuất, lệch dòng).
    // Thanh cuộn ngang của ô gõ chiếm chỗ ở đáy, nên thêm đệm đáy bằng đúng chiều cao đó để cuộn tới cuối vẫn khớp.
    function fitGutter() {
      const h = textarea.offsetHeight;
      if (!h) { gutter.style.height = ''; return; }
      const thanhNgang = Math.max(0, h - textarea.clientHeight);
      gutter.style.height = h + 'px';
      gutter.style.paddingBottom = (10 + thanhNgang) + 'px';
    }
    function syncScroll() {
      fitGutter();
      codeEl.style.transform = 'translate(' + (-textarea.scrollLeft) + 'px,' + (-textarea.scrollTop) + 'px)';
      gutter.scrollTop = textarea.scrollTop;
    }
    // Lăn chuột trên cột số dòng cũng cuộn code (thay vì cuộn cả trang)
    function onGutterWheel(e) {
      const truoc = textarea.scrollTop;
      textarea.scrollTop += e.deltaY;
      if (textarea.scrollTop !== truoc) e.preventDefault();
    }
    function setStatus(kind, msg) {
      status.className = 'ce-status' + (kind ? ' ' + kind : '');
      status.querySelector('.ce-msg').textContent = msg || '';
      status.style.display = (typeof opts.lint === 'function' || msg || diags.length) ? '' : 'none';
    }
    function renderList() {
      if (!opts.showList) { list.innerHTML = ''; return; }
      list.innerHTML = diags.slice(0, 8).map((d, i) =>
        '<li class="' + (d.severity === 'warning' ? 'warn' : '') + '" data-i="' + i + '"><b>Dòng ' + d.line + ':' + d.col + '</b><span>' + esc(d.message || '') +
        (d.hint ? ' <span class="h">· ' + esc(d.hint) + '</span>' : '') + '</span></li>').join('');
    }
    function setDiagnostics(arr) {
      diags = Array.isArray(arr) ? arr.slice() : [];
      const nErr = diags.filter(d => d.severity !== 'warning').length;
      const nWarn = diags.length - nErr;
      if (nErr) setStatus('bad', nErr + ' lỗi' + (nWarn ? ', ' + nWarn + ' cảnh báo' : '') + ' (gạch đỏ trong code)');
      else if (nWarn) setStatus('warn', nWarn + ' cảnh báo');
      else if (typeof opts.lint === 'function') setStatus('ok', 'Không thấy lỗi cú pháp');
      else setStatus('', '');
      renderList(); schedule();
    }
    function goTo(line, col) {
      const parts = textarea.value.split('\n');
      let pos = 0;
      for (let i = 0; i < Math.min(line - 1, parts.length); i++) pos += parts[i].length + 1;
      pos += Math.max(0, Math.min((col || 1) - 1, (parts[line - 1] || '').length));
      textarea.focus();
      textarea.setSelectionRange(pos, pos);
      const lh = parseFloat(getComputedStyle(textarea).lineHeight) || 20;
      textarea.scrollTop = Math.max(0, (line - 3) * lh);
      syncScroll();
    }
    list.addEventListener('click', e => {
      const li = e.target.closest('li[data-i]');
      if (li) { const d = diags[Number(li.dataset.i)]; if (d) goTo(d.line, d.col); }
    });
    async function runLint() {
      if (typeof opts.lint !== 'function') return;
      const seq = ++lintSeq;
      const code = textarea.value;
      if (!code.trim()) { setDiagnostics([]); setStatus('', ''); return; }
      setStatus('busy', 'Đang kiểm lỗi…');
      try {
        const r = await opts.lint(code, lang);
        if (seq !== lintSeq) return; // đã gõ tiếp, bỏ kết quả cũ
        if (!r || r.ok === false) { diags = []; renderList(); schedule(); setStatus('', (r && r.error) || 'Chưa kiểm lỗi được'); return; }
        setDiagnostics(r.diagnostics || []);
      } catch (e) {
        if (seq === lintSeq) setStatus('', 'Chưa kiểm lỗi được: ' + (e && e.message || ''));
      }
    }
    function scheduleLint() {
      clearTimeout(lintTimer);
      if (typeof opts.lint === 'function') lintTimer = setTimeout(runLint, opts.lintDelay);
    }
    // Gõ thì xóa gạch lỗi cũ ở dòng đang sửa cho đỡ rối, rồi kiểm lại sau khi ngừng gõ.
    function onInput() {
      if (diags.length) {
        const caretLine = textarea.value.slice(0, textarea.selectionStart).split('\n').length;
        const kept = diags.filter(d => d.line !== caretLine);
        if (kept.length !== diags.length) { diags = kept; renderList(); }
      }
      schedule(); scheduleLint();
    }
    // Tự đóng ngoặc và dấu nháy; gõ ký tự đóng ngay trước ký tự đóng giống hệt thì chỉ nhảy qua.
    const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };
    function onKeyDown(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const s = textarea.selectionStart, en = textarea.selectionEnd, v = textarea.value;
      const next = v[s];
      if ((e.key === ')' || e.key === ']' || e.key === '}' || e.key === '"' || e.key === "'") && s === en && next === e.key) {
        e.preventDefault(); textarea.setSelectionRange(s + 1, s + 1); return;
      }
      if (PAIRS[e.key] && s === en) {
        const prev = v[s - 1] || '';
        if ((e.key === '"' || e.key === "'") && /[\w\\]/.test(prev)) return; // đang gõ chữ như don't
        if (next && /[\w]/.test(next)) return;
        e.preventDefault();
        textarea.setRangeText(e.key + PAIRS[e.key], s, en, 'end');
        textarea.setSelectionRange(s + 1, s + 1);
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      if (e.key === 'Backspace' && s === en && s > 0 && PAIRS[v[s - 1]] === next && next !== undefined) {
        e.preventDefault();
        textarea.setRangeText('', s - 1, s + 1, 'end');
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    textarea.addEventListener('input', onInput);
    textarea.addEventListener('scroll', syncScroll);
    textarea.addEventListener('keydown', onKeyDown);
    gutter.addEventListener('wheel', onGutterWheel, { passive: false });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(syncScroll) : null;
    if (ro) ro.observe(textarea);

    const api = {
      el: wrap,
      textarea,
      refresh() { schedule(); scheduleLint(); },
      lintNow() { clearTimeout(lintTimer); return runLint(); },
      setLang(l) { lang = normLang(l); diags = []; renderList(); schedule(); scheduleLint(); },
      setDiagnostics,
      goTo,
      destroy() {
        clearTimeout(lintTimer);
        textarea.removeEventListener('input', onInput);
        textarea.removeEventListener('scroll', syncScroll);
        textarea.removeEventListener('keydown', onKeyDown);
        gutter.removeEventListener('wheel', onGutterWheel);
        if (ro) ro.disconnect();
        textarea.classList.remove('ce-ta');
        wrap.parentNode.insertBefore(textarea, wrap);
        wrap.remove(); status.remove(); list.remove();
        delete textarea.__ce;
      },
    };
    textarea.__ce = api;
    if (typeof opts.lint !== 'function') status.style.display = 'none';
    render();
    scheduleLint();
    return api;
  }

  const CodeEditor = { mount, tokenize, highlightHtml, normLang };
  if (typeof module !== 'undefined' && module.exports) module.exports = CodeEditor;
  else root.CodeEditor = CodeEditor;
})(typeof window !== 'undefined' ? window : this);
