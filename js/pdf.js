/* Tiny PDF writer for the GP summary. Dependency-free and fully on-device.
   A4, Helvetica / Helvetica-Bold (standard PDF fonts, WinAnsi), text, rectangles, circles.
   API uses a top-left origin in points: doc().page(), .text(x, y, s, {size, bold, gray}),
   .rect(x, y, w, h, {fill, stroke, w}), .circle(cx, cy, r, {fill}), .wrap(s, width, size, bold), .width(s, size, bold), .output(). */
window.CCPDF = (() => {
  const W1 = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500];
  const W2 = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];
  const CP = { 0x20ac: 128, 0x201a: 130, 0x192: 131, 0x201e: 132, 0x2026: 133, 0x2020: 134, 0x2021: 135, 0x2c6: 136, 0x2030: 137, 0x160: 138, 0x2039: 139, 0x152: 140, 0x17d: 142, 0x2018: 145, 0x2019: 146, 0x201c: 147, 0x201d: 148, 0x2022: 149, 0x2013: 150, 0x2014: 151, 0x2dc: 152, 0x2122: 153, 0x161: 154, 0x203a: 155, 0x153: 156, 0x17e: 158, 0x178: 159, 0x2212: 45, 0x00a0: 32 };
  const code = ch => { const c = ch.codePointAt(0); if (c >= 32 && c < 127) return c; if (c >= 160 && c < 256) return c; return CP[c] ?? 63; };
  const width = (s, size = 10, bold = false) => [...String(s)].reduce((a, ch) => a + ((bold ? W2 : W1)[code(ch) - 32] || 556), 0) * size / 1000;
  const esc = s => [...String(s)].map(ch => { const c = code(ch); if (c === 40 || c === 41 || c === 92) return '\\' + String.fromCharCode(c); if (c > 126) return '\\' + c.toString(8).padStart(3, '0'); return String.fromCharCode(c); }).join('');
  const n = v => (Math.round(v * 100) / 100).toString();
  const H = 842;
  function wrap(s, w, size = 10, bold = false) {
    const out = [];
    String(s).split(/\n/).forEach(par => {
      let line = '';
      par.split(/\s+/).filter(Boolean).forEach(word => {
        const t = line ? line + ' ' + word : word;
        if (width(t, size, bold) <= w) line = t;
        else { if (line) out.push(line); while (width(word, size, bold) > w) { let k = word.length; while (k > 1 && width(word.slice(0, k), size, bold) > w) k--; out.push(word.slice(0, k)); word = word.slice(k); } line = word; }
      });
      out.push(line);
    });
    return out;
  }
  function doc() {
    const pages = [];
    let cur;
    const api = {
      page() { cur = []; pages.push(cur); return api; },
      text(x, y, s, o = {}) { cur.push(`BT /${o.bold ? 'F2' : 'F1'} ${n(o.size || 10)} Tf ${n(o.gray ?? 0)} g ${n(x)} ${n(H - y)} Td (${esc(s)}) Tj ET`); return api; },
      rect(x, y, w, h, o = {}) {
        const p = `${n(x)} ${n(H - y - h)} ${n(w)} ${n(h)} re`;
        if (o.fill != null) cur.push(`${n(o.fill)} g ${p} f`);
        if (o.stroke != null) cur.push(`${n(o.stroke)} G ${n(o.w || 0.5)} w ${p} S`);
        return api;
      },
      circle(cx, cy, r, o = {}) {
        const k = 0.5523 * r, X = cx, Y = H - cy;
        const p = `${n(X + r)} ${n(Y)} m ${n(X + r)} ${n(Y + k)} ${n(X + k)} ${n(Y + r)} ${n(X)} ${n(Y + r)} c ${n(X - k)} ${n(Y + r)} ${n(X - r)} ${n(Y + k)} ${n(X - r)} ${n(Y)} c ${n(X - r)} ${n(Y - k)} ${n(X - k)} ${n(Y - r)} ${n(X)} ${n(Y - r)} c ${n(X + k)} ${n(Y - r)} ${n(X + r)} ${n(Y - k)} ${n(X + r)} ${n(Y)} c`;
        cur.push(`${n(o.fill ?? 0)} g ${p} f`);
        return api;
      },
      wrap, width,
      output() {
        const objs = [];
        const add = s => (objs.push(s), objs.length);
        add('<< /Type /Catalog /Pages 2 0 R >>');
        add('PAGES');
        add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
        add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
        add('<< /Producer (Command Centre) /Title (GP summary) >>');
        const kids = pages.map(ops => {
          const body = ops.join('\n');
          const c = add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
          return add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${c} 0 R >>`);
        });
        objs[1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(k => k + ' 0 R').join(' ')}] >>`;
        let out = '%PDF-1.4\n', offs = [];
        objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
        const xref = out.length;
        out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
        out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF`;
        return new TextEncoder().encode(out);
      }
    };
    return api.page();
  }
  return { doc, width, wrap };
})();
