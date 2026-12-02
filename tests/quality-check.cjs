const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');

const APP_URL = process.env.GIGSUNO_APP_URL || 'http://localhost:3000';
const CHROME_PATH = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function clickButtonContaining(page, text) {
  const clicked = await page.$$eval('button', (buttons, expected) => {
    const target = buttons.find((button) => button.innerText.includes(expected));
    if (!target) return false;
    target.click();
    return true;
  }, text);
  assert.equal(clicked, true, `expected a button containing "${text}"`);
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(APP_URL, { waitUntil: 'networkidle2' });
    await page.waitForSelector('#auth-title');

    assert.equal(await page.$eval('#auth-title', (element) => element.textContent), 'WELCOME BACK');
    assert.ok(await page.$('input[autocomplete="current-password"]'));
    console.log('PASS: worker sign-in page loads');

    await clickButtonContaining(page, 'New to GigSuno? Create worker account');
    await page.waitForFunction(() => document.querySelector('#auth-title')?.textContent === 'CREATE YOUR ACCOUNT');
    assert.equal(await page.$eval('input[autocomplete="new-password"]', (input) => input.minLength), 12);
    assert.ok(await page.$('fieldset legend'));
    console.log('PASS: worker registration exposes required account and language fields');

    await clickButtonContaining(page, 'Owner portal');
    await page.waitForFunction(() => document.querySelector('#auth-title')?.textContent === 'OWNER ACCESS');
    assert.match(await page.$eval('body', (element) => element.innerText), /provisioned privately/i);
    const hasPublicAccountCreation = await page.$$eval(
      'button',
      (buttons) => buttons.some((button) => /create.*account/i.test(button.innerText)),
    );
    assert.equal(hasPublicAccountCreation, false);
    console.log('PASS: owner access is private and has no public registration');

    await page.setViewport({ width: 390, height: 844 });
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    assert.equal(hasHorizontalOverflow, false, 'mobile auth screen should not overflow horizontally');
    console.log('PASS: auth screen fits a narrow mobile viewport');
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
