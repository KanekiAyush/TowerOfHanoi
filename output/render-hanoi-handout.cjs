const { createRequire } = require('node:module');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const projectRequire = createRequire(path.resolve(__dirname, '../tower-of-hanoi/package.json'));
const { chromium } = projectRequire('playwright');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 1.5 });
    await page.goto(pathToFileURL(path.join(__dirname, 'tower-of-hanoi-project-overview.html')).href);
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => document.fonts.ready);
    const geometry = await page.evaluate(() => {
      const sheet = document.querySelector('.sheet');
      const footer = document.querySelector('footer').getBoundingClientRect();
      const concepts = document.querySelector('.concepts').getBoundingClientRect();
      const bounds = sheet.getBoundingClientRect();
      return {
        sheetHeight: bounds.height,
        scrollHeight: sheet.scrollHeight,
        contentBottom: concepts.bottom,
        footerTop: footer.top,
        footerBottom: footer.bottom,
        wordCount: document.body.innerText.trim().split(/\s+/).length,
      };
    });
    if (geometry.scrollHeight > geometry.sheetHeight + 2 || geometry.contentBottom > geometry.footerTop - 8 || geometry.footerBottom > geometry.sheetHeight - 20) {
      throw new Error('Document overflow: ' + JSON.stringify(geometry));
    }
    const pdfPath = path.join(__dirname, 'Tower-of-Hanoi-Project-Overview.pdf');
    await page.pdf({ path: pdfPath, format: 'A4', printBackground: true, preferCSSPageSize: true, tagged: true, outline: true });
    await page.screenshot({ path: path.join(__dirname, 'tower-of-hanoi-pdf-preview.png'), fullPage: true });
    const pdf = fs.readFileSync(pdfPath);
    const pageCount = (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
    if (pageCount !== 1) throw new Error('Expected one PDF page, received ' + pageCount);
    console.log(JSON.stringify({ pdfPath, pageCount, bytes: pdf.length, ...geometry }));
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
