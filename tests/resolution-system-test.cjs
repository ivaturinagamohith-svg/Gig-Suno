const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');

const APP_URL = process.env.GIGSUNO_APP_URL || 'http://localhost:3000';
const CHROME_PATH = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function main() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const page = await browser.newPage();
    await page.goto(APP_URL, { waitUntil: 'networkidle2' });
    await page.waitForSelector('.footer-disclaimer');

    const disclaimer = await page.$eval('.footer-disclaimer', (element) => element.innerText);
    assert.match(disclaimer, /submitted through official platform channels/i);
    assert.match(disclaimer, /does not guarantee refunds/i);
    assert.match(disclaimer, /does not guarantee refunds, investigate disputes or receive live platform responses/i);

    const pageText = await page.$eval('body', (element) => element.innerText);
    assert.doesNotMatch(pageText, /Test Approved Refund|Test Rejection|SWG-TK-\d+/);
    console.log('PASS: grievance guidance does not imply a real platform submission, response, or outcome');
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
