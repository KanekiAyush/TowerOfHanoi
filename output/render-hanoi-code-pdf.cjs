const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const projectRequire = createRequire(path.resolve(__dirname, '../tower-of-hanoi/package.json'));
const { chromium } = projectRequire('playwright');

const source = fs.readFileSync(path.join(__dirname, 'tower-of-hanoi-main-code.js'), 'utf8');
const pages = [];
for (const [index, line] of source.split(/\r?\n/).entries()) {
  if (line.startsWith('// PDF SECTION: ')) {
    pages.push({ title: line.slice(16), lines: [] });
  } else if (pages.length) {
    pages.at(-1).lines.push({ number: index + 1, text: line });
  }
}
for (const page of pages) while (page.lines.at(-1)?.text === '') page.lines.pop();
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function highlight(line) {
  const token = /\/\/.*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\b(?:const|let|function|if|else|return|throw|new|null|false|true)\b|\b\d+(?:\.\d+)?\b/g;
  let html = '', position = 0;
  for (const match of line.matchAll(token)) {
    html += escape(line.slice(position, match.index));
    const value = match[0];
    const kind = value.startsWith('//') ? 'comment' : /^['"]/.test(value) ? 'string' : /^\d/.test(value) ? 'number' : 'keyword';
    html += `<span class="${kind}">${escape(value)}</span>`;
    position = match.index + value.length;
  }
  return html + escape(line.slice(position));
}
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Tower of Hanoi Main Code with Comments</title><style>
@page { size:A4; margin:0; }
* { box-sizing:border-box; }
html,body { margin:0; color:#24332e; background:#fff; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
body { font-family:'Segoe UI',Arial,sans-serif; }
.sheet { width:210mm; height:297mm; padding:11mm 13mm 10mm; display:flex; flex-direction:column; break-after:page; }
.sheet:last-child { break-after:auto; }
header { border-bottom:1px solid #d8e2d8; padding-bottom:12px; margin-bottom:13px; }
.topline { display:flex; align-items:baseline; justify-content:space-between; gap:15px; }
h1 { margin:0; font:400 21pt/1.1 Georgia,serif; color:#315846; }
.tag { color:#68796d; font-size:8pt; text-transform:uppercase; letter-spacing:1px; }
h2 { margin:9px 0 0; font-size:12pt; line-height:1.3; color:#365b78; font-weight:600; }
.code { background:#f6f8f5; border-left:3px solid #829c86; padding:10px 8px 10px 0; }
.line { display:grid; grid-template-columns:30px minmax(0,1fr); column-gap:9px; min-height:17.4px; }
.line-number { font:8pt/17.4px Consolas,'Courier New',monospace; text-align:right; color:#8a948c; user-select:none; }
.line code { display:block; white-space:pre; font:9.5pt/17.4px Consolas,'Courier New',monospace; color:#283730; }
.comment { color:#526d54; }
.keyword { color:#285c90; font-weight:600; }
.string { color:#995132; }
.number { color:#795a9d; }
footer { margin-top:auto; padding-top:9px; border-top:1px solid #dce4dc; display:flex; justify-content:space-between; gap:10px; font-size:8pt; color:#6a786e; }
footer code { font-family:Consolas,'Courier New',monospace; }
</style></head><body>${pages.map((page, index) => `<section class="sheet"><header><div class="topline"><h1>Tower of Hanoi</h1><span class="tag">JavaScript · Main code</span></div><h2>${index + 1}. ${escape(page.title)}</h2></header><div class="code">${page.lines.map(line => `<div class="line"><span class="line-number" aria-hidden="true">${line.number}</span><code>${highlight(line.text) || ' '}</code></div>`).join('')}</div><footer><span>Commented study copy · Source: <code>src/lib/hanoi.js</code></span><span>${index + 1} / ${pages.length}</span></footer></section>`).join('')}</body></html>`;
const htmlPath = path.join(__dirname, 'tower-of-hanoi-main-code.html');
fs.writeFileSync(htmlPath, html);

(async () => {
  const browser = await chromium.launch({ channel:'msedge', headless:true });
  try {
    const page = await browser.newPage({ viewport:{ width:794, height:1123 }, deviceScaleFactor:1.5 });
    await page.goto(pathToFileURL(htmlPath).href);
    await page.emulateMedia({ media:'print' });
    await page.evaluate(() => document.fonts.ready);
    const layouts = await page.evaluate(() => [...document.querySelectorAll('.sheet')].map((sheet,index) => {
      const bounds=sheet.getBoundingClientRect(), code=sheet.querySelector('.code').getBoundingClientRect(), footer=sheet.querySelector('footer').getBoundingClientRect();
      const clipped=[...sheet.querySelectorAll('.line code')].filter(line=>line.scrollWidth > line.clientWidth + 1).map(line=>line.textContent);
      return {page:index+1,height:bounds.height,scrollHeight:sheet.scrollHeight,codeBottom:code.bottom-bounds.top,footerTop:footer.top-bounds.top,footerBottom:footer.bottom-bounds.top,clipped};
    }));
    for (const layout of layouts) {
      if (layout.scrollHeight > layout.height+2 || layout.codeBottom > layout.footerTop-7 || layout.footerBottom > layout.height-20 || layout.clipped.length) {
        throw new Error('Layout overflow: '+JSON.stringify(layout));
      }
    }
    const pdfPath=path.join(__dirname,'Tower-of-Hanoi-Main-Code.pdf');
    await page.pdf({ path:pdfPath, format:'A4', printBackground:true, preferCSSPageSize:true, tagged:true, outline:true });
    for(let i=0;i<pages.length;i++) await page.locator('.sheet').nth(i).screenshot({path:path.join(__dirname,`hanoi-main-code-page-${i+1}.png`)});
    const pdf=fs.readFileSync(pdfPath);
    const pageCount=(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;
    if(pageCount!==pages.length) throw new Error(`Expected ${pages.length} pages; received ${pageCount}`);
    console.log(JSON.stringify({pdfPath,pageCount,bytes:pdf.length,sections:pages.map(p=>({title:p.title,lines:p.lines.length})),layouts}));
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
