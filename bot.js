const puppeteer = require('puppeteer');
const fs = require('fs');
const crypto = require('crypto');

const REGISTER_URL = 'https://alicorecorporation.name.ng/user/register.php?ref=GL87KQ';
const LOGIN_URL = 'https://alicorecorporation.name.ng/user/login.php';
const TASKS_URL = 'https://alicorecorporation.name.ng/user/tasks.php';
const REF_CODE = 'GL87KQ';

const GITHUB_REPO = process.env.GITHUB_REPO || 'samir9156/Adsglaxybypass';
const GITHUB_PATH = process.env.GITHUB_PATH || 'accounts.txt';
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

const RAILWAY_TOKEN = process.env.RAILWAY_TOKEN;
const RAILWAY_SERVICE_ID = process.env.RAILWAY_SERVICE_ID;
const RAILWAY_ENVIRONMENT_ID = process.env.RAILWAY_ENVIRONMENT_ID;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function randomString(len) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  return Array.from(crypto.randomBytes(len))
    .map((b) => chars[b % chars.length])
    .join('');
}

function generateCredentials() {
  const first = randomString(5).toLowerCase();
  const last = randomString(5).toLowerCase();
  const num = Math.floor(100 + Math.random() * 900);
  const email = `${first}${last}${num}@gmail.com`;

  // Screenshot jaisa pattern: Upper + lower + digits + . and *
  const password =
    randomString(3).toUpperCase() +
    randomString(4).toLowerCase() +
    '.' +
    randomString(3) +
    '*' +
    randomString(3).toLowerCase();

  return { email, password };
}

async function clickByText(page, text) {
  const ok = await page.evaluate((txt) => {
    const target = txt.toLowerCase();
    const all = Array.from(
      document.querySelectorAll('button, a, input[type="submit"], [role="button"], div, span')
    );
    const visible = all.filter((el) => {
      const s = window.getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      const t = (el.innerText || el.value || el.textContent || '').trim().toLowerCase();
      return t.includes(target);
    });
    visible.sort(
      (a, b) =>
        (a.innerText || a.value || '').length - (b.innerText || b.value || '').length
    );
    const best =
      visible.find((el) =>
        ['BUTTON', 'A', 'INPUT'].includes(el.tagName) ||
        el.getAttribute('role') === 'button'
      ) || visible[0];
    if (best) {
      best.scrollIntoView({ block: 'center' });
      best.click();
      return true;
    }
    return false;
  }, text);
  return ok;
}

async function fillInput(page, selectors, value) {
  for (const sel of selectors) {
    const el = await page.$(sel);
    if (el) {
      await el.click({ clickCount: 3 });
      await page.keyboard.press('Backspace');
      await el.type(value, { delay: 25 });
      return true;
    }
  }
  return false;
}

async function registerAccount(page, email, password) {
  await page.goto(REGISTER_URL, { waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(1500);

  await fillInput(
    page,
    ['input[type="email"]', 'input[name*="email" i]', 'input[placeholder*="@" i]'],
    email
  );

  const passInputs = await page.$$('input[type="password"]');
  if (passInputs.length >= 1) {
    await passInputs[0].click({ clickCount: 3 });
    await page.keyboard.press('Backspace');
    await passInputs[0].type(password, { delay: 25 });
  }
  if (passInputs.length >= 2) {
    await passInputs[1].click({ clickCount: 3 });
    await page.keyboard.press('Backspace');
    await passInputs[1].type(password, { delay: 25 });
  }

  // Referral code box (prefilled GL87KQ ho ya khaali, ensure kar do)
  const refSelectors = [
    `input[value="${REF_CODE}"]`,
    'input[name*="ref" i]',
    'input[id*="ref" i]',
    'input[placeholder*="ref" i]',
    'input[placeholder*="GL87KQ" i]',
  ];
  let filledRef = false;
  for (const sel of refSelectors) {
    const el = await page.$(sel);
    if (el) {
      const val = await page.evaluate((e) => e.value, el);
      if (!val || val.trim() === '') {
        await el.click({ clickCount: 3 });
        await page.keyboard.type(REF_CODE, { delay: 25 });
      }
      filledRef = true;
      break;
    }
  }
  if (!filledRef) {
    // Fallback: text inputs mein se jo email/password nahi hai usme REF_CODE daal do
    const textInputs = await page.$$('input[type="text"], input:not([type])');
    for (const inp of textInputs) {
      const meta = await page.evaluate((e) => ({
        name: (e.name || '').toLowerCase(),
        id: (e.id || '').toLowerCase(),
        ph: (e.placeholder || '').toLowerCase(),
        val: (e.value || '').trim(),
      }), inp);
      if (
        !meta.name.includes('email') &&
        !meta.id.includes('email') &&
        !meta.ph.includes('@') &&
        !meta.val
      ) {
        await inp.click({ clickCount: 3 });
        await inp.type(REF_CODE, { delay: 25 });
        break;
      }
    }
  }

  await clickByText(page, 'Create Account');
  await sleep(4000);

  const bodyText = await page.evaluate(() => document.body.innerText.toLowerCase());
  if (
    !bodyText.includes('successful') &&
    !bodyText.includes('please login') &&
    !bodyText.includes('welcome back') &&
    !bodyText.includes('sign in')
  ) {
    throw new Error('Registration confirmation nahi mila');
  }
}

async function loginAccount(page, email, password) {
  await sleep(1000);
  const isLoginPage = await page.evaluate(() => {
    const txt = document.body.innerText.toLowerCase();
    return txt.includes('welcome back') || txt.includes('sign in');
  });

  if (!isLoginPage) {
    await page.goto(LOGIN_URL, { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(1500);
  }

  await fillInput(
    page,
    ['input[type="email"]', 'input[name*="email" i]', 'input[placeholder*="@" i]'],
    email
  );
  await fillInput(
    page,
    ['input[type="password"]', 'input[name*="password" i]'],
    password
  );

  await clickByText(page, 'Sign In');
  await sleep(4000);

  const loggedIn = await page.evaluate(() => {
    const txt = document.body.innerText.toLowerCase();
    return (
      txt.includes('total balance') ||
      txt.includes('vip') ||
      txt.includes('tasks') ||
      txt.includes('deposit')
    );
  });
  if (!loggedIn) {
    // Kabhi kabhi redirect slow hota hai
    await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 }).catch(() => {});
    await sleep(2000);
  }
}

async function processTasks(page) {
  // Tasks page par jao
  await clickByText(page, 'Go Tasks').catch(() => false);
  await sleep(2000);

  let hasUnlock = await page.evaluate(() =>
    document.body.innerText.toLowerCase().includes('unlock')
  );
  if (!hasUnlock) {
    await clickByText(page, 'Tasks');
    await sleep(2500);
    hasUnlock = await page.evaluate(() =>
      document.body.innerText.toLowerCase().includes('unlock')
    );
  }
  if (!hasUnlock) {
    await page.goto(TASKS_URL, { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(2500);
  }

  // 1) Daily task UNLOCK ($2.40)
  await page.waitForFunction(
    () => document.body.innerText.toLowerCase().includes('unlock'),
    { timeout: 15000 }
  );
  await clickByText(page, 'UNLOCK');
  await sleep(3500);

  // 2) Telegram bonus JOIN & CLAIM ($3.20) - bina Telegram app/session ke
  const claimed = await clickByText(page, 'JOIN & CLAIM');
  if (!claimed) {
    await clickByText(page, 'Join & Claim');
  }
  await sleep(4000);

  // Verify reward text (agar page par dikhe)
  const summary = await page.evaluate(() => {
    const t = document.body.innerText;
    const got240 = /2\.40/.test(t);
    const got320 = /3\.20|Reward Received/i.test(t);
    return { got240, got320, snippet: t.slice(0, 400) };
  });

  return summary;
}

async function updateGitHubDatabase(email, password) {
  if (!GITHUB_TOKEN) {
    console.log('GITHUB_TOKEN missing, skip DB update');
    return;
  }
  const url = `https://api.github.com/repos/${GITHUB_REPO}/contents/${GITHUB_PATH}`;
  const headers = {
    Authorization: `Bearer ${GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'alicore-bot',
  };

  let sha = null;
  let content = '';
  try {
    const res = await fetch(url, { headers });
    if (res.ok) {
      const data = await res.json();
      sha = data.sha;
      content = Buffer.from(data.content || '', 'base64').toString('utf8');
    }
  } catch (e) {
    console.log('Fetch accounts.txt error:', e.message);
  }

  const line = `${email} | ${password} | $5.60 CLAIMED | ${new Date().toISOString()}\n`;
  const updated = content + line;

  const body = {
    message: `Added account ${email}`,
    content: Buffer.from(updated, 'utf8').toString('base64'),
    ...(sha ? { sha } : {}),
  };

  const put = await fetch(url, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!put.ok) {
    const err = await put.text();
    throw new Error(`GitHub update failed: ${put.status} ${err}`);
  }
  console.log('accounts.txt updated on GitHub');
}

async function triggerRailwayRedeploy() {
  if (!RAILWAY_TOKEN || !RAILWAY_SERVICE_ID || !RAILWAY_ENVIRONMENT_ID) {
    console.log('Railway env vars missing, exiting without redeploy');
    return;
  }
  const query = `
    mutation serviceInstanceRedeploy($environmentId: String!, $serviceId: String!) {
      serviceInstanceRedeploy(environmentId: $environmentId, serviceId: $serviceId)
    }
  `;
  const res = await fetch('https://backboard.railway.app/graphql/v2', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RAILWAY_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query,
      variables: {
        environmentId: RAILWAY_ENVIRONMENT_ID,
        serviceId: RAILWAY_SERVICE_ID,
      },
    }),
  });
  const txt = await res.text();
  console.log('Railway redeploy response:', res.status, txt.slice(0, 200));
}

async function runBot() {
  const { email, password } = generateCredentials();
  console.log('Starting run with:', email);

  const browser = await puppeteer.launch({
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--window-size=390,844',
    ],
  });

  try {
    const context = browser.defaultBrowserContext();
    await context.overridePermissions('https://alicorecorporation.name.ng', []);
    const page = await context.newPage();

    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await page.setUserAgent(
      'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36'
    );

    page.on('dialog', async (d) => {
      try { await d.dismiss(); } catch {}
    });

    // Telegram popup/tab open ho to turant close kar do, main page intact rahe
    context.on('targetcreated', async (target) => {
      if (target.type() === 'page') {
        const p = await target.page();
        if (p && p !== page) {
          await sleep(800);
          await p.close().catch(() => {});
        }
      }
    });

    await registerAccount(page, email, password);
    await loginAccount(page, email, password);
    const summary = await processTasks(page);
    console.log('Task summary:', JSON.stringify(summary));

    await updateGitHubDatabase(email, password);
    fs.appendFileSync('local_accounts.log', `${email} | ${password}\n`);

    await triggerRailwayRedeploy();
  } catch (err) {
    console.error('Run failed:', err.message);
  } finally {
    await browser.close().catch(() => {});
    process.exit(0);
  }
}

runBot();
