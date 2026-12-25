/**
 * 花生衣柜 v0.3.0 回归测试（node --test）。
 * 不启动 DSH、不碰真实桌宠：用临时目录和 mock API 测配置合并、升级同步、
 * 完整性校验、当前标记、防重复状态、切换校验与失败回滚。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as W from '../index.js';

const here = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(here, '..', 'package.json'), 'utf8'));

function writeJson(path, value) { writeFileSync(path, JSON.stringify(value, null, 2) + '\n', 'utf8'); }

function makeFixture() {
  const root = mkdtempSync(join(tmpdir(), 'hs-wardrobe-test-'));
  const bundled = join(root, 'pkg', 'pets');
  const petDir = join(root, 'dsh', 'dsh-pet', 'pet');
  const pluginDir = join(root, 'dsh', 'huasheng-wardrobe');
  const mainConfig = join(root, 'dsh', 'dsh-pet', 'main-config.jsonc');
  mkdirSync(join(bundled, 'hs-alpha-animation'), { recursive: true });
  mkdirSync(join(bundled, 'hs-beta-animation'), { recursive: true });
  mkdirSync(dirname(mainConfig), { recursive: true });
  writeJson(join(bundled, 'hs-alpha-config.json'), {
    pets: [{ id: 'hs-alpha', name: '花生·学院装（原版动画）', display: 'none', position: { corner: 'top-right', marginX: 24, marginY: 100 }, clicks: { 开心: '开心跃动' }, newField: 'v1' }],
  });
  writeJson(join(bundled, 'hs-beta-config.json'), {
    pets: [{ id: 'hs-beta', name: '花生·蓝卫衣运动装（原版动画）', display: 'none', position: { corner: 'top-right', marginX: 24, marginY: 100 }, clicks: { 出拳: '出拳' }, newField: 'v1' }],
  });
  writeFileSync(join(bundled, 'hs-alpha-animation', '待机呼吸.webm'), 'alpha-v1');
  writeFileSync(join(bundled, 'hs-alpha-animation', '元气挥手.webm'), 'alpha-wave-v1');
  writeFileSync(join(bundled, 'hs-beta-animation', '待机呼吸.webm'), 'beta-v1');
  writeFileSync(mainConfig, '{\n  // 主宠配置\n  "pets": [{ "id": "main", "name": "蓝毛小女仆", "display": "none" }]\n}\n');
  return {
    root, bundled, petDir, pluginDir, mainConfig,
    opts(extra = {}) { return { petDir, pluginDir, bundledPets: bundled, log: () => {}, backupStamp: 'test-stamp', ...extra }; },
    cleanup() { try { rmSync(root, { recursive: true, force: true }); } catch { /* windows temp lock */ } },
  };
}

test('版本号同步：package.json 与 index.js 一致，且为 0.3.1', () => {
  assert.equal(W.VERSION, '0.3.1');
  assert.equal(pkg.version, W.VERSION);
  assert.equal(pkg.type, 'module');
});

test('stripJsonc：保留字符串里的 // 与 /*，去掉注释和行尾逗号前的注释', () => {
  const obj = W.parseJsonc('{\n // 注释\n "url": "https://a.b/c/*d*/\", "s": "// keep /* yes */", /* block\n comment */ "n": 1,\n "t": "结束"\n}');
  assert.equal(obj.url, 'https://a.b/c/*d*/');
  assert.equal(obj.s, '// keep /* yes */');
  assert.equal(obj.n, 1);
  assert.equal(obj.t, '结束');
  assert.equal(W.parseJsonc('{坏的'), null);
});

test('installPacks：全新安装补全两套配置与素材，并写版本/完整性标记', () => {
  const fx = makeFixture();
  try {
    const r = W.installPacks(fx.opts());
    assert.deepEqual([...r.installed].sort(), ['hs-alpha', 'hs-beta']);
    assert.equal(r.copiedFiles, 3);
    assert.equal(r.integrity.ok, true);
    assert.equal(r.integrity.kinds, 2);
    assert.equal(r.integrity.files, 5);
    assert.deepEqual(r.integrity.modified, []);
    const inst = JSON.parse(readFileSync(join(fx.pluginDir, 'installed.json'), 'utf8'));
    assert.equal(inst.version, '0.3.1');
    assert.equal(inst.integrity.ok, true);
    assert.ok(inst.files['hs-alpha-config.json']);
    assert.ok(inst.files['hs-alpha-animation/待机呼吸.webm']);
    assert.match(inst.files['hs-beta-animation/待机呼吸.webm'], /^[0-9a-f]{64}$/);
    assert.equal(W.verifyInstalled({ petDir: fx.petDir, pluginDir: fx.pluginDir, bundledPets: fx.bundled }).ok, true);
    assert.equal(existsSync(join(fx.petDir, 'hs-alpha-config.json')), true);
  } finally { fx.cleanup(); }
});

test('升级：同步新字段/新素材，保留用户改的名字、display、position；改过的旧素材先备份再覆盖', () => {
  const fx = makeFixture();
  try {
    W.installPacks(fx.opts());
    const userCfgPath = join(fx.petDir, 'hs-alpha-config.json');
    const cfg = JSON.parse(readFileSync(userCfgPath, 'utf8'));
    cfg.pets[0].name = '我的学院装';
    cfg.pets[0].display = 'desktop';
    cfg.pets[0].position.marginX = 77;
    writeJson(userCfgPath, cfg);
    writeFileSync(join(fx.petDir, 'hs-alpha-animation', '待机呼吸.webm'), 'alpha-user-custom');

    // 模拟下一版包：改配置字段、换待机动画、加一个新动画
    writeJson(join(fx.bundled, 'hs-alpha-config.json'), {
      pets: [{ id: 'hs-alpha', name: '花生·学院装（原版动画）', display: 'none', position: { corner: 'top-right', marginX: 24, marginY: 100 }, clicks: { 开心: '雀跃庆祝' }, newField: 'v2' }],
    });
    writeFileSync(join(fx.bundled, 'hs-alpha-animation', '待机呼吸.webm'), 'alpha-v2');
    writeFileSync(join(fx.bundled, 'hs-alpha-animation', '雀跃庆祝.webm'), 'alpha-cheer-v2');

    const r = W.installPacks(fx.opts({ version: '0.3.1' }));
    const after = JSON.parse(readFileSync(userCfgPath, 'utf8'));
    assert.equal(after.pets[0].name, '我的学院装');
    assert.equal(after.pets[0].display, 'desktop');
    assert.equal(after.pets[0].position.marginX, 77);
    assert.equal(after.pets[0].newField, 'v2');
    assert.equal(after.pets[0].clicks['开心'], '雀跃庆祝');
    assert.equal(readFileSync(join(fx.petDir, 'hs-alpha-animation', '待机呼吸.webm'), 'utf8'), 'alpha-v2');
    assert.equal(readFileSync(join(fx.petDir, 'hs-alpha-animation', '雀跃庆祝.webm'), 'utf8'), 'alpha-cheer-v2');
    assert.ok(r.updatedConfigs >= 1);
    assert.ok(r.updatedAssets >= 2);
    assert.equal(r.backedUp, 1);
    const bak = join(r.backupDir, 'hs-alpha-animation', '待机呼吸.webm');
    assert.equal(existsSync(bak), true);
    assert.equal(readFileSync(bak, 'utf8'), 'alpha-user-custom');
    assert.equal(r.integrity.ok, true);
    assert.equal(r.integrity.version, '0.3.1');
    assert.equal(JSON.parse(readFileSync(join(fx.pluginDir, 'installed.json'), 'utf8')).version, '0.3.1');
  } finally { fx.cleanup(); }
});

test('完整性校验：缺了素材/配置会报 ok:false；再跑一次 installPacks 能补齐', () => {
  const fx = makeFixture();
  try {
    W.installPacks(fx.opts());
    rmSync(join(fx.petDir, 'hs-alpha-animation', '元气挥手.webm'));
    rmSync(join(fx.petDir, 'hs-beta-config.json'));
    const bad = W.verifyInstalled({ petDir: fx.petDir, pluginDir: fx.pluginDir, bundledPets: fx.bundled });
    assert.equal(bad.ok, false);
    assert.ok(bad.missing.includes('hs-alpha-animation/元气挥手.webm'));
    assert.ok(bad.missing.includes('hs-beta-config.json'));
    const r = W.installPacks(fx.opts());
    assert.equal(r.copiedFiles, 1); // 素材补了 1 个；配置缺失另行重装，不计入 copiedFiles
    assert.equal(r.integrity.ok, true);
    assert.equal(W.verifyInstalled({ petDir: fx.petDir, pluginDir: fx.pluginDir, bundledPets: fx.bundled }).ok, true);
  } finally { fx.cleanup(); }
});

test('菜单：✔当前标记、32 字上限、≤20 项、切换中锁菜单、失败后出现重试项', () => {
  const fx = makeFixture();
  try {
    W.installPacks(fx.opts());
    // 初始：主宠 hidden，两套隐藏 → 没有 ✔当前
    let st = W.readState({ petDir: fx.petDir, mainConfig: fx.mainConfig, bundledPets: fx.bundled });
    assert.equal(st.mainVisible, false);
    let entries = W.buildEntries(st);
    assert.deepEqual(entries.map((e) => e.label), [W.MAIN_LABEL, '花生衣柜：学院装（原版动画）', '花生衣柜：蓝卫衣运动装（原版动画）']);
    for (const e of entries) assert.ok(e.label.length <= 32, e.label + ' 超过 32 字');

    // 学院装当前显示 → 只有它带 ✔当前
    const alphaPath = join(fx.petDir, 'hs-alpha-config.json');
    const alpha = JSON.parse(readFileSync(alphaPath, 'utf8'));
    alpha.pets[0].display = 'desktop';
    writeJson(alphaPath, alpha);
    st = W.readState({ petDir: fx.petDir, mainConfig: fx.mainConfig, bundledPets: fx.bundled });
    entries = W.buildEntries(st);
    assert.equal(entries[0].current, false);
    assert.equal(entries[1].current, true);
    assert.ok(entries[1].label.endsWith(' ✔当前'));
    assert.ok(!entries[2].label.includes('✔'));
    assert.ok(entries.every((e) => e.label.length <= 32));
    assert.ok(entries.length <= 20);

    // 主宠可见 → 原版主宠带 ✔当前
    writeFileSync(fx.mainConfig, JSON.stringify({ pets: [{ id: 'main', name: '原版', display: 'desktop' }] }));
    st = W.readState({ petDir: fx.petDir, mainConfig: fx.mainConfig, bundledPets: fx.bundled });
    entries = W.buildEntries(st);
    assert.equal(entries[0].current, true);
    assert.ok(entries[0].label.endsWith(' ✔当前'));

    // 切换中：只返回一项锁菜单
    assert.deepEqual(W.buildEntries(st, { busy: true }), [{ kind: 'busy', label: W.BUSY_LABEL }]);
    assert.ok(W.BUSY_LABEL.length <= 32);

    // 失败后：末尾多一个重试入口
    const withErr = W.buildEntries(st, { error: { message: 'x' } });
    assert.equal(withErr.at(-1).kind, 'retry');
    assert.equal(withErr.at(-1).label, W.RETRY_LABEL);
    assert.ok(W.RETRY_LABEL.length <= 32);

    // 超长衣服名会截断，仍 ≤32 字
    const long = W.buildEntries({ mainOrig: [], mainVisible: false, packs: [{ kind: 'x', id: 'x', name: '花生·' + '超长名字'.repeat(8), short: '超长名字'.repeat(8), display: 'desktop', current: true }] });
    assert.ok(long[0].label.length <= 32, long[0].label + ' len=' + long[0].label.length);
    assert.ok(long[0].label.endsWith(' ✔当前'));
  } finally { fx.cleanup(); }
});

test('planSwitch：每次只留一套可见；原版主宠/每套衣服的目标状态都算对', () => {
  const st = {
    mainOrig: [{ id: 'main', display: 'none' }], mainVisible: false, mainDisplay: 'none',
    packs: [
      { kind: 'hs-alpha', id: 'hs-alpha', name: '学院装', display: 'desktop', current: true },
      { kind: 'hs-beta', id: 'hs-beta', name: '运动装', display: 'none', current: false },
    ],
  };
  const toMap = (desired) => Object.fromEntries(desired.map((d) => [d.id, d.display]));
  assert.deepEqual(toMap(W.planSwitch(st, { kind: 'hs-beta', id: 'hs-beta' })), { main: 'none', 'hs-alpha': 'none', 'hs-beta': 'desktop' });
  assert.deepEqual(toMap(W.planSwitch(st, { kind: 'hs-alpha', id: 'hs-alpha' })), { main: 'none', 'hs-alpha': 'desktop', 'hs-beta': 'none' });
  assert.deepEqual(toMap(W.planSwitch(st, { kind: 'main', id: 'main' })), { main: 'desktop', 'hs-alpha': 'none', 'hs-beta': 'none' });
  // 原版主宠为 both 时切回保持 both
  const stBoth = { ...st, mainOrig: [{ id: 'main', display: 'both' }], mainVisible: true, mainDisplay: 'both' };
  assert.deepEqual(toMap(W.planSwitch(stBoth, { kind: 'hs-alpha', id: 'hs-alpha' })), { main: 'none', 'hs-alpha': 'both', 'hs-beta': 'none' });
});

function makeMock(initial, opts = {}) {
  const displays = { ...initial };
  const calls = [];
  const api = {
    async setDisplay(id, display) {
      calls.push([id, display]);
      if (opts.failWhen && opts.failWhen(id, display)) return { ok: false, message: 'mock fail' };
      if (!(opts.noWrite && opts.noWrite(id, display))) displays[id] = display;
      return { ok: true };
    },
  };
  const read = () => ({
    mainOrig: [{ id: 'main', display: displays.main }],
    mainVisible: displays.main === 'desktop' || displays.main === 'both',
    mainDisplay: displays.main === 'none' ? 'none' : displays.main,
    packs: [
      { kind: 'hs-alpha', id: 'hs-alpha', name: '花生·学院装（原版动画）', display: displays['hs-alpha'], current: displays['hs-alpha'] === 'desktop' },
      { kind: 'hs-beta', id: 'hs-beta', name: '花生·蓝卫衣运动装（原版动画）', display: displays['hs-beta'], current: displays['hs-beta'] === 'desktop' },
    ],
  });
  return { api, read, displays, calls };
}

test('switchWithRollback：成功时写入全部状态并校验通过', async () => {
  const m = makeMock({ main: 'none', 'hs-alpha': 'desktop', 'hs-beta': 'none' });
  const r = await W.switchWithRollback({ api: m.api, read: m.read, entry: { kind: 'hs-beta', id: 'hs-beta', name: '花生·蓝卫衣运动装（原版动画）' }, delayMs: 1, verifyTries: 2 });
  assert.equal(r.ok, true);
  assert.equal(r.changed, 3);
  assert.deepEqual(m.displays, { main: 'none', 'hs-alpha': 'none', 'hs-beta': 'desktop' });
  assert.equal(m.calls.length, 3);
});

test('switchWithRollback：写入后校验没对上 → 回滚到切换前的状态并报失败', async () => {
  const initial = { main: 'none', 'hs-alpha': 'desktop', 'hs-beta': 'none' };
  const m = makeMock(initial, { noWrite: (id) => id === 'hs-beta' });
  const r = await W.switchWithRollback({ api: m.api, read: m.read, entry: { kind: 'hs-beta', id: 'hs-beta', name: '运动装' }, delayMs: 1, verifyTries: 2 });
  assert.equal(r.ok, false);
  assert.equal(r.rolledBack, true);
  assert.match(r.message, /校验/);
  assert.deepEqual(m.displays, initial);
  // 最后 3 次调用是回滚（把 main / alpha / beta 都写回原状态）
  assert.deepEqual(m.calls.slice(-3).map(([id, d]) => [id, d]), [['main', 'none'], ['hs-alpha', 'desktop'], ['hs-beta', 'none']]);
});

test('switchWithRollback：某一步 API 返回失败 → 同样回滚，不留下半截换装状态', async () => {
  const initial = { main: 'none', 'hs-alpha': 'desktop', 'hs-beta': 'none' };
  const m = makeMock(initial, { failWhen: (id, d) => id === 'hs-beta' && d === 'desktop' });
  const r = await W.switchWithRollback({ api: m.api, read: m.read, entry: { kind: 'hs-beta', id: 'hs-beta', name: '运动装' }, delayMs: 1, verifyTries: 2 });
  assert.equal(r.ok, false);
  assert.equal(r.rolledBack, true);
  assert.match(r.message, /mock fail/);
  assert.deepEqual(m.displays, initial);
});

test('candidatePetApis：显式 API / 前缀 / 端口可配置，否则按已知前缀兜底', () => {
  assert.deepEqual(W.candidatePetApis(5555, {}), ['http://127.0.0.1:5555/dsh-pet-7340', 'http://127.0.0.1:5555/dsh-pet']);
  assert.deepEqual(W.candidatePetApis(5555, { HUASHENG_WARDROBE_PET_API: 'http://127.0.0.1:9/api/' }), ['http://127.0.0.1:9/api']);
  assert.deepEqual(W.candidatePetApis(5555, { HUASHENG_WARDROBE_PET_API_PREFIX: '/my-pet' })[0], 'http://127.0.0.1:5555/my-pet');
  assert.equal(W.candidatePetApis(5555, { HUASHENG_WARDROBE_PET_PORT: '6789' })[0], 'http://127.0.0.1:6789/dsh-pet-7340');
});

test('从 v0.2.0 升级：旧 installed.json 没有逐文件 hash 时，改过的旧素材也先备份再覆盖', () => {
  const fx = makeFixture();
  try {
    W.installPacks(fx.opts());
    // v0.2.0 的 installed.json：没有 files / integrity
    writeJson(join(fx.pluginDir, 'installed.json'), { version: '0.2.0', at: '2026-12-18T00:00:00.000Z', installed: ['hs-alpha', 'hs-beta'], kept: [], copiedFiles: 3 });
    const dst = join(fx.petDir, 'hs-alpha-animation', '待机呼吸.webm');
    writeFileSync(dst, 'user-edited-in-0.2.0');
    writeFileSync(join(fx.bundled, 'hs-alpha-animation', '待机呼吸.webm'), 'alpha-v3');

    const r = W.installPacks(fx.opts({ version: '0.3.0' }));
    assert.equal(readFileSync(dst, 'utf8'), 'alpha-v3');
    assert.equal(r.updatedAssets, 1);
    assert.equal(r.backedUp, 1);
    assert.ok(r.backupDir);
    const bak = join(r.backupDir, 'hs-alpha-animation', '待机呼吸.webm');
    assert.equal(readFileSync(bak, 'utf8'), 'user-edited-in-0.2.0');
  } finally { fx.cleanup(); }
});
