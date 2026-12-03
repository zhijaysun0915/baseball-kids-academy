import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const screenshotsDir = path.join(repoRoot, 'docs', 'screenshots');

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];

function findBrowser() {
  for (const p of CHROME_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No headless Chromium/Edge browser found on system.');
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function runStaticChecks() {
  const indexPath = path.join(repoRoot, 'index.html');
  const rivalsPath = path.join(repoRoot, 'rivals-game.js');
  const academyPath = path.join(repoRoot, 'academy-broadcast.js');
  const html = fs.readFileSync(indexPath, 'utf8');
  const rivals = fs.readFileSync(rivalsPath, 'utf8');
  const academy = fs.readFileSync(academyPath, 'utf8');

  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  if (scripts.length === 0) {
    throw new Error('No inline <script> block found in index.html');
  }
  scripts.forEach((src, i) => {
    new Function(src);
    if (src.trim().length === 0) throw new Error(`Inline script ${i} is empty`);
  });
  new Function(rivals);
  new Function(academy);

  const ids = new Set([...html.matchAll(/\bid=["']([^"']+)["']/g)].map((m) => m[1]));
  const refsHtml = [...html.matchAll(/getElementById\(["']([^"']+)["']\)/g)].map((m) => m[1]);
  const refsRivals = [...rivals.matchAll(/getElementById\(["']([^"']+)["']\)/g)].map((m) => m[1]);
  const missingHtml = [...new Set(refsHtml.filter((id) => !ids.has(id)))];
  const missingRivals = [...new Set(refsRivals.filter((id) => !ids.has(id)))];

  if (missingHtml.length > 0 || missingRivals.length > 0) {
    throw new Error(`Missing DOM IDs: html=${JSON.stringify(missingHtml)}, rivals=${JSON.stringify(missingRivals)}`);
  }

  return {
    inlineScriptsChecked: scripts.length,
    rivalsJsSyntaxOk: true,
    academyBroadcastJsSyntaxOk: true,
    totalDomIds: ids.size,
    missingDomIdsCount: 0,
  };
}

function startStaticServer() {
  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.json': 'application/json; charset=utf-8',
  };

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url, 'http://127.0.0.1');
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath === '/') relPath = '/index.html';
      const filePath = path.join(repoRoot, relPath);
      if (!filePath.startsWith(repoRoot) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, port });
    });
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.consoleErrors = [];
    this.pageExceptions = [];
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', (err) => reject(err));
      this.ws.addEventListener('message', (event) => {
        const msg = JSON.parse(event.data.toString());
        if (msg.id) {
          const handler = this.pending.get(msg.id);
          if (handler) {
            this.pending.delete(msg.id);
            if (msg.error) handler.reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
            else handler.resolve(msg.result);
          }
        } else if (msg.method) {
          if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
            this.consoleErrors.push(
              (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ')
            );
          }
          if (msg.method === 'Runtime.exceptionThrown') {
            const det = msg.params?.exceptionDetails;
            this.pageExceptions.push(det?.exception?.description || det?.text || 'Unknown Runtime exception');
          }
        }
      });
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`Evaluate exception: ${res.exceptionDetails.exception?.description || res.exceptionDetails.text}`);
    }
    return res.result?.value;
  }

  close() {
    try {
      this.ws.close();
    } catch {}
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForCdpTarget(cdpPort, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const resp = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
      if (resp.ok) {
        const list = await resp.json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page;
      }
    } catch {}
    await sleep(200);
  }
  throw new Error(`Timed out waiting for CDP target on port ${cdpPort}`);
}

async function capturePng(cdp, filename) {
  await cdp.evaluate('window.scrollTo(0, 0); new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
  await sleep(180);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  const outPath = path.join(screenshotsDir, filename);
  fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
  return { filename, bytes: fs.statSync(outPath).size };
}

async function main() {
  fs.mkdirSync(screenshotsDir, { recursive: true });
  for (const oldFile of fs.readdirSync(screenshotsDir)) {
    if (oldFile.endsWith('.png')) fs.unlinkSync(path.join(screenshotsDir, oldFile));
  }

  const staticResults = runStaticChecks();

  const browserExe = findBrowser();
  const cdpPort = await getFreePort();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'baseball-v290-cdp-'));
  const { server, port: httpPort } = await startStaticServer();

  const chromeArgs = [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    '--window-size=1440,980',
    '--force-device-scale-factor=1',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ];

  const chromeProc = spawn(browserExe, chromeArgs, { stdio: 'ignore' });
  let cdp = null;

  try {
    const target = await waitForCdpTarget(cdpPort);
    cdp = new CDPClient(target.webSocketDebuggerUrl);
    await cdp.connect();

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 980,
      deviceScaleFactor: 1,
      mobile: false,
    });

    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/index.html` });

    // Wait for page load + Tailwind runtime styling
    let styled = false;
    for (let i = 0; i < 45; i++) {
      const ready = await cdp.evaluate(`(() => {
        if (!document.body) return { readyState: document.readyState, ok: false };
        const bg = getComputedStyle(document.body).backgroundColor;
        const ok = document.readyState === 'complete' && bg && bg !== 'rgba(0, 0, 0, 0)' && typeof RG !== 'undefined';
        return { readyState: document.readyState, bg, ok };
      })()`);
      if (ready.ok) {
        styled = true;
        break;
      }
      await sleep(250);
    }
    if (!styled) {
      throw new Error('Page did not finish loading/styling in time');
    }

    // Physics Assertions
    const physicsChecks = await cdp.evaluate(`(() => {
      const fourSeam = computePitchTrajectory('4seam', 92, 2000, 1, 1);
      const fsPlate = fourSeam.pts.find(p => p.y >= 14.0) || fourSeam.pts.at(-1);
      const fsGrav = fourSeam.gravPts.find(p => p.y >= 14.0) || fourSeam.gravPts.at(-1);
      const fourSeamLiftCm = Math.round((fsPlate.z - fsGrav.z) * 100);

      const curve = computePitchTrajectory('curve', 68, 2200, 1, 1);
      const cvPlate = curve.pts.find(p => p.y >= 14.0) || curve.pts.at(-1);
      const cvGrav = curve.gravPts.find(p => p.y >= 14.0) || curve.gravPts.at(-1);
      const curveDropCm = Math.round((cvPlate.z - cvGrav.z) * 100);
      const curveBounced = Boolean(cvPlate.bounced);

      const dirtPitch = computePitchTrajectory('4seam', 85, 1800, 1, 3);
      const dirtBounced = dirtPitch.pts.some(p => p.bounced);

      const hit = simulateBattedBallPhysics(18, 105, 0.85, 0);
      const states = [...new Set(hit.pts.map(p => p.state))];

      return {
        fourSeamLiftCm,
        curveDropCm,
        curveBounced,
        dirtBounced,
        hitCarryDist: hit.carryDist,
        hitTotalDist: hit.totalDist,
        hitBounceCount: hit.bounces.length,
        hitStates: states,
      };
    })()`);

    if (!(physicsChecks.fourSeamLiftCm > 0)) {
      throw new Error(`Expected 4seam positive Magnus lift, got ${physicsChecks.fourSeamLiftCm} cm`);
    }
    if (!(physicsChecks.curveDropCm < 0) || physicsChecks.curveBounced) {
      throw new Error(`Unexpected curveball physics: ${JSON.stringify(physicsChecks)}`);
    }
    if (!physicsChecks.dirtBounced) {
      throw new Error('Expected dirt pitch (row=3) to trigger ground bounce');
    }
    if (!(physicsChecks.hitBounceCount >= 1 && physicsChecks.hitTotalDist > physicsChecks.hitCarryDist)) {
      throw new Error(`Unexpected batted ball physics: ${JSON.stringify(physicsChecks)}`);
    }
    if (!['air', 'bouncing', 'rolling'].every((s) => physicsChecks.hitStates.includes(s))) {
      throw new Error(`Missing batted ball state(s): ${JSON.stringify(physicsChecks.hitStates)}`);
    }

    // v2.9.0 Rivals 3D Engine Assertions
    const rivalsChecks = await cdp.evaluate(`(() => {
      switchMainTab('game');
      const secVisible = !document.getElementById('sec-game').classList.contains('hidden');

      const formatsTested = [];
      ['clutch', '3inn', '9inn', 'derby', 'ace'].forEach(fmt => {
        setRivalsMatchFormat(fmt);
        clearTimeout(RG.autoNextTimer);
        clearInterval(RG.countdownInterval);
        formatsTested.push(RG.matchFormat);
      });

      setRivalsMatchFormat('clutch');
      clearTimeout(RG.autoNextTimer);
      clearInterval(RG.countdownInterval);
      setRivalsRole('pitcher');
      RG.autoPitcher = false;
      startRivalsPitchAction();
      const enteredPinpoint = RG.phase === 'pinpoint_ring';
      if (RG.animId) cancelAnimationFrame(RG.animId);

      setRivalsRole('batter');
      startRivalsFieldPlay(18, 106, 10, 162);
      if (RG.animId) cancelAnimationFrame(RG.animId);
      const fieldModeActive = RG.cameraMode === 'field'
        && RG.fieldPts.length > 10
        && RG.fielders.length === 9
        && RG.activeRunners.length >= 1
        && Boolean(RG.hitStatcast);

      const canvas = document.getElementById('rivalsBroadcastCanvas');
      const px = canvas.getContext('2d').getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data;
      const canvasNonEmpty = (px[0] + px[1] + px[2] + px[3]) > 0;

      return { secVisible, formatsTested, enteredPinpoint, fieldModeActive, canvasNonEmpty };
    })()`);

    if (!rivalsChecks.secVisible || rivalsChecks.formatsTested.length !== 5 || !rivalsChecks.enteredPinpoint || !rivalsChecks.fieldModeActive || !rivalsChecks.canvasNonEmpty) {
      throw new Error(`Rivals v2.9.0 check failed: ${JSON.stringify(rivalsChecks)}`);
    }

    // Capture 9 Real v2.9.0 Screenshots
    const screenshots = [];

    // 1. v2.9.0 Rivals Duel Batter Cam (Dodger Stadium Daytime Broadcast)
    await cdp.evaluate(`(() => {
      switchMainTab('game');
      setRivalsMatchFormat('clutch');
      clearTimeout(RG.autoNextTimer);
      clearInterval(RG.countdownInterval);
      setRivalsRole('batter');
      RG.occupiedBases = [true, true, false];
      launchRivals3DPitch();
      if (RG.animId) cancelAnimationFrame(RG.animId);
      RG.pitchIdx = Math.floor(RG.pitchPts.length * 0.65);
      RG.batX = 0.05;
      RG.batZ = 0.72;
      updateRivalsHUD();
      renderRivalsCanvas();
    })()`);
    screenshots.push(await capturePng(cdp, '01_rivals_v290_duel_batter.png'));

    // 2. v2.9.0 Ace Challenge (Pitcher + Sweeper Card + Pinpoint Release Ring)
    await cdp.evaluate(`(() => {
      switchMainTab('game');
      setRivalsMatchFormat('ace');
      clearTimeout(RG.autoNextTimer);
      clearInterval(RG.countdownInterval);
      setRivalsRole('pitcher');
      selectRivalsPitchCard('sweeper');
      if (RG.animId) cancelAnimationFrame(RG.animId);
      RG.aimX = 0.22;
      RG.aimZ = 0.58;
      RG.phase = 'pinpoint_ring';
      RG.ringRadius = 0.40;
      updateRivalsHUD();
      renderRivalsCanvas();
    })()`);
    screenshots.push(await capturePng(cdp, '02_rivals_v290_pitcher_ace.png'));

    // 3. v2.9.0 Home Run Derby Mode
    await cdp.evaluate(`(() => {
      switchMainTab('game');
      setRivalsMatchFormat('derby');
      clearTimeout(RG.autoNextTimer);
      clearInterval(RG.countdownInterval);
      launchRivals3DPitch();
      if (RG.animId) cancelAnimationFrame(RG.animId);
      RG.pitchIdx = Math.floor(RG.pitchPts.length * 0.62);
      updateRivalsHUD();
      renderRivalsCanvas();
    })()`);
    screenshots.push(await capturePng(cdp, '03_rivals_v290_hr_derby.png'));

    // 4. v2.9.0 3D Stadium Follow Cam (Air + Bounce + Roll + Statcast HUD)
    await cdp.evaluate(`(() => {
      switchMainTab('game');
      setRivalsMatchFormat('clutch');
      clearTimeout(RG.autoNextTimer);
      clearInterval(RG.countdownInterval);
      RG.occupiedBases = [true, false, true];
      setRivalsRole('batter');
      startRivalsFieldPlay(18, 106, 10, 162);
      if (RG.animId) cancelAnimationFrame(RG.animId);
      RG.fieldIdx = Math.floor(RG.fieldPts.length * 0.85);
      const pt = RG.fieldPts[RG.fieldIdx];
      RG.ballPos = { x: pt.x, y: pt.y, z: pt.z, state: pt.state, dist: pt.dist };
      RG.activeRunners.forEach((r) => { r.pos = Math.min(r.targetBase, r.pos + 0.5); });
      updateRivalsHUD();
      renderRivalsCanvas();
    })()`);
    screenshots.push(await capturePng(cdp, '04_rivals_v290_stadium_physics.png'));

    // 5. Academy Unit 1: 3D Pitching Physics & Grip Lab
    await cdp.evaluate(`(() => {
      switchMainTab('pitching');
      selectPitch('4seam');
      if (pitchLabAnimId) cancelAnimationFrame(pitchLabAnimId);
      pitchLabAnimIdx = pitchLabPoints.length - 1;
      drawPitchSim();
    })()`);
    screenshots.push(await capturePng(cdp, '05_academy_pitching_3d.png'));

    // 6. Academy Unit 2: 3D Fielding & Base Covering
    await cdp.evaluate(`(() => {
      switchMainTab('fielding');
      drawFieldingSkill();
      drawBaseCover();
    })()`);
    screenshots.push(await capturePng(cdp, '06_academy_fielding_3d.png'));

    // 7. Academy Unit 3: 3D Batting Grip & Bounce/Rolling Lab
    await cdp.evaluate(`(() => {
      switchMainTab('batting');
      setHitType('line');
      if (hitLabAnimId) cancelAnimationFrame(hitLabAnimId);
      hitLabAnimIdx = hitLabPoints.length - 1;
      drawHitSim();
    })()`);
    screenshots.push(await capturePng(cdp, '07_academy_batting_3d.png'));

    // 8. Academy Unit 4: 3D Baserunning Tactics
    await cdp.evaluate(`(() => {
      switchMainTab('baserunning');
      selectBaseScenario('tagup');
      if (baseSimAnimId) cancelAnimationFrame(baseSimAnimId);
      baseSimProgress = 0.58;
      drawDiamond();
    })()`);
    screenshots.push(await capturePng(cdp, '08_academy_baserunning_3d.png'));

    // 9. Unit 5: Quiz Challenge E2E
    const quizResult = await cdp.evaluate(`(() => {
      switchMainTab('quiz');
      resetQuiz();
      const cards = document.querySelectorAll('#quiz-container > div');
      quizQuestions.forEach((q, idx) => {
        const btns = cards[idx].querySelectorAll('button');
        btns[q.ans].click();
      });
      return {
        scoreBadge: document.getElementById('quiz-score-badge').textContent.trim(),
        finalMsg: document.getElementById('quiz-final-msg').textContent.trim(),
      };
    })()`);

    if (quizResult.scoreBadge !== '得分：5 / 5' || !quizResult.finalMsg.includes('五星全能棒球小國手')) {
      throw new Error(`Quiz E2E check failed: ${JSON.stringify(quizResult)}`);
    }
    screenshots.push(await capturePng(cdp, '09_quiz_challenge.png'));

    const report = {
      timestamp: new Date().toISOString(),
      version: 'v2.9.0',
      browserExe: path.basename(browserExe),
      staticResults,
      physicsChecks,
      rivalsChecks,
      quizResult,
      consoleErrors: cdp.consoleErrors,
      pageExceptions: cdp.pageExceptions,
      screenshots,
    };

    console.log(JSON.stringify(report, null, 2));

    if (cdp.consoleErrors.length > 0 || cdp.pageExceptions.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    if (cdp) cdp.close();
    try {
      chromeProc.kill();
    } catch {}
    server.close();
    await sleep(300);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }
}

main().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
