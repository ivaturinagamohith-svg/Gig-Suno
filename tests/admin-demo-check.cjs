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
    const consoleErrors = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(APP_URL, { waitUntil: 'networkidle2' });
    await page.waitForSelector('#auth-title');

    // 1. Portfolio disclaimer check
    const footerText = await page.$eval('.footer-disclaimer', (el) => el.innerText);
    assert.match(footerText, /early-stage independent product prototype/i);
    assert.match(footerText, /submitted through official platform channels/i);
    console.log('PASS: portfolio and governance disclaimers rendered');

    // 2. Register a new worker and create/save a grievance in worker portal
    await clickButtonContaining(page, 'New to GigSuno? Create worker account');
    await page.waitForFunction(() => document.querySelector('#auth-title')?.textContent === 'CREATE YOUR ACCOUNT');
    const uniquePhone = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    await page.type('input[autocomplete="name"]', 'Isolation Test Worker');
    await page.type('input[autocomplete="tel"]', uniquePhone);
    await page.type('input[autocomplete="new-password"]', 'StrongWorkerPass#2026');
    await page.$$eval('.auth-choice input[type="checkbox"]', (boxes) => {
      // Ensure Swiggy platform checkbox is checked
      const swiggy = boxes.find((box) => box.parentElement?.innerText.includes('Swiggy'));
      if (swiggy && !swiggy.checked) swiggy.click();
    });
    await clickButtonContaining(page, 'CREATE WORKER ACCOUNT');
    await page.waitForFunction(() => document.body.innerText.includes('YOUR CASES'));
    console.log('PASS: worker registration and dashboard load');

    // Create and save a grievance via Assistant text fallback
    await clickButtonContaining(page, 'Voice Grievance');
    await page.waitForSelector('.assistant-controls form input');
    const sendText = async (msg) => {
      await page.type('.assistant-controls form input', msg);
      await page.click('.assistant-controls form button[type="submit"]');
    };
    await sendText('Payment deduction issue');
    await sendText('Swiggy');
    await sendText('450');
    await sendText('2026-11-12');
    await sendText('PRIV-ORDER-9988');
    await sendText('Deduction was made without valid reason');
    await sendText('No attachment');
    await page.waitForFunction(() => /save draft/i.test(document.body.innerText));
    const saveClicked = await page.$$eval('button', (buttons) => {
      const btn = buttons.find((b) => /save draft/i.test(b.innerText));
      if (!btn) return false;
      btn.click();
      return true;
    });
    assert.equal(saveClicked, true, 'expected Save draft button in assistant');
    await page.waitForFunction(() => /GS-\d{4}-\d+/.test(document.body.innerText));
    console.log('PASS: worker grievance created and saved with generated reference ID');

    // Logout worker
    await page.click('button[aria-label="Sign out"]');
    await page.waitForSelector('#auth-title');

    // 3. Check Owner portal in standalone mode blocks fake owner sign-in
    await clickButtonContaining(page, 'Owner portal');
    await page.waitForFunction(() => document.querySelector('#auth-title')?.textContent === 'OWNER ACCESS');
    const bodyOnOwner = await page.$eval('body', (el) => el.innerText);
    assert.match(bodyOnOwner, /requires the GigSuno server/i);
    console.log('PASS: static preview clarifies private owner portal requires backend server');

    // 4. Enter Admin Demo
    await clickButtonContaining(page, 'Admin Demo — Explore the Admin Dashboard');
    await page.waitForSelector('.admin-demo-notice');
    const demoNotice = await page.$eval('.admin-demo-notice', (el) => el.innerText);
    assert.match(demoNotice, /You're exploring the GigSuno Admin Demo/i);
    const adminBody = await page.$eval('.admin-shell', (el) => el.innerText);
    assert.match(adminBody, /ADMIN DEMO/);
    assert.match(adminBody, /GS-DEMO-2026-001/);
    assert.doesNotMatch(adminBody, /Isolation Test Worker/);
    assert.doesNotMatch(adminBody, /PRIV-ORDER-9988/);
    console.log('PASS: Admin Demo loaded with fictional records isolated from worker records');

    // 5. Inspect GS-DEMO-2026-001 and sample evidence preview
    await clickButtonContaining(page, 'GS-DEMO-2026-001');
    await page.waitForSelector('.admin-detail-heading');
    const imgOk = await page.waitForFunction(() => {
      const img = document.querySelector('.admin-evidence-previews img');
      return img && img.complete && img.naturalWidth > 0;
    });
    assert.ok(imgOk, 'sample evidence image preview should render');
    console.log('PASS: sample evidence preview rendered cleanly');

    // 6. Test interactive review workflow (Under Admin Review -> Additional Information Required -> Under Admin Review -> Ready -> Submission -> Response -> Outcome)
    await page.select('.admin-action-grid form:nth-of-type(1) select', 'Under Admin Review');
    await clickButtonContaining(page, 'Save review');
    await page.waitForFunction(() => document.querySelector('.admin-detail-heading')?.parentElement?.innerText.includes('Under Admin Review'));

    await page.select('.admin-action-grid form:nth-of-type(1) select', 'Additional Information Required');
    await page.waitForSelector('.admin-action-grid form:nth-of-type(1) textarea');
    await page.type('.admin-action-grid form:nth-of-type(1) textarea', 'Upload hub settlement receipt.');
    await clickButtonContaining(page, 'Save review');
    await page.waitForFunction(() => document.body.innerText.includes('Upload hub settlement receipt.'));
    console.log('PASS: demo admin requested additional information');

    await page.select('.admin-action-grid form:nth-of-type(1) select', 'Under Admin Review');
    await clickButtonContaining(page, 'Save review');
    await page.waitForFunction(() => document.querySelector('.admin-case-row.selected em')?.textContent === 'Under Admin Review');

    await page.select('.admin-action-grid form:nth-of-type(1) select', 'Ready for External Submission');
    await clickButtonContaining(page, 'Save review');
    await page.waitForFunction(() => document.querySelector('.admin-case-row.selected em')?.textContent === 'Ready for External Submission');

    await page.type('.admin-action-grid form:nth-of-type(2) textarea', 'Verified payout ledger in demo.');
    await clickButtonContaining(page, 'Add private note');
    await page.waitForFunction(() => document.body.innerText.includes('Verified payout ledger in demo.'));

    await page.type('.admin-action-grid form:nth-of-type(3) input[maxlength="160"]', 'DEMO-TKT-7712');
    await page.click('.admin-confirm input[type="checkbox"]');
    await clickButtonContaining(page, 'Record verified submission');
    await page.waitForFunction(() => document.querySelector('.admin-case-row.selected em')?.textContent === 'Submitted to External Platform');

    await page.type('.admin-action-grid form:nth-of-type(4) textarea', 'Simulated platform response: approved adjustment.');
    await clickButtonContaining(page, 'Record external response');
    await page.waitForFunction(() => document.querySelector('.admin-case-row.selected em')?.textContent === 'External Response Received');

    await page.type('.admin-action-grid form:nth-of-type(5) input[type="number"]', '420');
    await page.type('.admin-action-grid form:nth-of-type(5) textarea', 'Simulated full refund recorded.');
    await clickButtonContaining(page, 'Record outcome for worker confirmation');
    await page.waitForFunction(() => document.body.innerText.includes('Outcome: Full refund'));
    console.log('PASS: full interactive demo review, submission, response, and outcome workflow passed');

    // 7. Workers and Analytics tabs
    await clickButtonContaining(page, 'Workers');
    await page.waitForSelector('.admin-table-wrap');
    const workersText = await page.$eval('.admin-table-wrap', (el) => el.innerText);
    assert.match(workersText, /Arjun Rao \(Demo\)/);
    assert.doesNotMatch(workersText, /Isolation Test Worker/);

    await clickButtonContaining(page, 'Analytics');
    await page.waitForSelector('.admin-analytics-summary');
    const analyticsText = await page.$eval('.admin-analytics', (el) => el.innerText);
    assert.match(analyticsText, /2026-10/);
    assert.match(analyticsText, /Unexpected payment deduction/);
    console.log('PASS: demo Workers and Analytics tabs rendered fictional metrics');

    // 8. Reset demo
    await clickButtonContaining(page, 'Reset demo');
    await clickButtonContaining(page, 'Grievances');
    await page.waitForFunction(() => document.querySelector('.admin-case-list')?.innerText.includes('GS-DEMO-2026-001'));
    const firstRowStatus = await page.$eval('.admin-case-row em', (el) => el.innerText);
    assert.notEqual(firstRowStatus, 'Under Admin Review', 'reset should restore initial demo statuses');
    console.log('PASS: Reset demo restored initial fictional state');

    // 9. Mobile responsiveness in Admin Demo
    await page.setViewport({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    assert.equal(mobileOverflow, false, 'mobile Admin Demo should not overflow horizontally');
    console.log('PASS: Admin Demo fits mobile viewport without horizontal overflow');

    // 10. Logout
    await page.click('button[aria-label="Sign out"]');
    await page.waitForSelector('#auth-title');
    console.log('PASS: Admin Demo sign out returns to auth screen');

    assert.equal(consoleErrors.length, 0, `unexpected page errors: ${consoleErrors.join('; ')}`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
