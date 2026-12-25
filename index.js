/**
 * huasheng-wardrobe —— 给 dsh-pet 的「花生衣柜」 v0.3.0
 *
 * 思路（参考并感谢社区项目 pet-dress，代码 MIT）：
 *   0. 先用 dsh-pet 自己的 /state 探一下；没装 dsh-pet 就什么都不做。
 *   1. 把自带四套衣服（学院装 / 汉服 / 小鲸鱼睡衣 / 蓝卫衣运动装）按 dsh-pet 的
 *      pet pack 约定装到 $DSH_HOME/dsh-pet/pet/：升级时同步新素材，保留用户改过的
 *      名字 / 显示状态 / 位置；改过的旧素材先备份再覆盖；不删用户其他宠物包。
 *   2. 通过 dsh-pet 的公开 HTTP 接口注册右键菜单「花生衣柜：学院装」等；
 *      点哪套就显示哪套，其余收起（single 模式）；菜单里还带「原版主宠」可切回。
 *   3. v0.3：菜单显示「✔当前」；切换中锁菜单防连点；每次切换写完再读配置校验，
 *      不对就回滚，并在菜单里给出「⚠ 上次切换失败，点此重试」。
 *
 * 不修改 dsh-pet 一行代码；只走公开接口 + pet/ 目录约定。
 * 菜单：POST <petApi>/menu/item { owner, labels, target }
 * 事件：GET  <petApi>/menu/events?owner=... （读取即消费）
 * 切换：POST <petApi>/pet-display { id, display }
 *
 * petApi 默认自动探测（/dsh-pet-7340 → /dsh-pet），可用环境变量覆盖：
 *   HUASHENG_WARDROBE_PET_API=http://127.0.0.1:端口/dsh-pet-7340
 *   HUASHENG_WARDROBE_PET_API_PREFIX=/自定义前缀
 *   HUASHENG_WARDROBE_PET_PORT=端口
 *
 * 代码 MIT；素材（pets/ 下的 webm 与形象）CC BY-NC-SA 4.0，非商业，署名见 README/NOTICE。
 */
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const OWNER = 'huasheng-wardrobe';
export const VERSION = '0.4.0';
export const BUSY_LABEL = '花生衣柜：切换中…';
export const RETRY_LABEL = '花生衣柜：⚠ 上次切换失败，点此重试';
export const MAIN_LABEL = '花生衣柜：原版主宠';

const BUNDLED_PETS = join(dirname(fileURLToPath(import.meta.url)), 'pets');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const nowIso = () => new Date().toISOString();
const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const sha256File = (file) => sha256(readFileSync(file));

function defaultDirs(env = process.env) {
  const dshHome = env.DSH_HOME || join(homedir(), '.dsh');
  return {
    dshHome,
    petDir: join(dshHome, 'dsh-pet', 'pet'),
    mainConfig: join(dshHome, 'dsh-pet', 'main-config.jsonc'),
    pluginDir: join(dshHome, 'huasheng-wardrobe'),
    bundledPets: BUNDLED_PETS,
  };
}

// 固定在插件状态目录留一份诊断日志（控制台日志在 DSH 重启后的窗口里看不到）。
const LOG_FILE = join(defaultDirs().pluginDir, 'plugin.log');
const appendLog = (tag, s) => {
  try { mkdirSync(dirname(LOG_FILE), { recursive: true }); appendFileSync(LOG_FILE, new Date().toISOString() + ' [' + tag + '] ' + s + '\n'); } catch { /* diagnostics only */ }
};
const dbg = (s) => appendLog('dbg', s);

/** 去掉 JSONC 注释，但保留字符串里的 //、/*（默认 config 的提示词里可能有 URL / 斜杠）。 */
export function stripJsonc(text) {
  let out = '';
  let i = 0;
  let inStr = false;
  while (i < text.length) {
    const c = text[i];
    const n = text[i + 1];
    if (inStr) {
      out += c;
      if (c === '\\') { out += text[i + 1] ?? ''; i += 2; continue; }
      if (c === '"') inStr = false;
      i += 1;
      continue;
    }
    if (c === '"') { inStr = true; out += c; i += 1; continue; }
    if (c === '/' && n === '/') { while (i < text.length && text[i] !== '\n') i += 1; continue; }
    if (c === '/' && n === '*') { i += 2; while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i += 1; i += 2; continue; }
    out += c;
    i += 1;
  }
  return out;
}
export function parseJsonc(text) {
  try {
    const raw = JSON.parse(stripJsonc(text));
    return raw && typeof raw === 'object' ? raw : null;
  } catch { return null; }
}
export function readJsonc(path) {
  try { return parseJsonc(readFileSync(path, 'utf8')); } catch { return null; }
}
/** 对象转稳定字符串：键排序后比较，避免「内容一样、键序不同」反复写盘。 */
export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map((k) => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  return JSON.stringify(value);
}

// 衣柜里有哪些衣服，由包里 pets/*-config.json 决定（v0.2 起不再写死四套；放新衣服包进去就能多一套）。
export function discoverKinds(bundledPets = BUNDLED_PETS) {
  try {
    return readdirSync(bundledPets)
      .filter((f) => f.endsWith('-config.json'))
      .map((f) => f.slice(0, -'-config.json'.length))
      .sort();
  } catch { return []; }
}

/**
 * 合并「包里的新配置」和「用户已安装的旧配置」：
 * 以新配置为底（拿到新字段/新动作/新动画文件名），但保留用户改过的
 * name（名字）、display（当前显示状态）和 position（摆放位置）；
 * 用户额外加进这份 config 的其他宠物实例也保留。不删用户其他宠物包。
 */
export function mergePackConfig(src, dst) {
  const fresh = structuredClone(src);
  if (!dst || typeof dst !== 'object' || !Array.isArray(dst.pets)) return fresh;
  const merged = { ...dst, ...fresh, pets: [] };
  const dstById = new Map((dst.pets || []).filter((p) => p && typeof p.id === 'string').map((p) => [p.id, p]));
  const seen = new Set();
  for (const sp of fresh.pets || []) {
    const out = structuredClone(sp);
    const dp = dstById.get(sp.id);
    if (dp) {
      if (typeof dp.name === 'string' && dp.name) out.name = dp.name;
      if (['none', 'desktop', 'both', 'web'].includes(dp.display)) out.display = dp.display;
      if (dp.position !== undefined) out.position = structuredClone(dp.position);
    }
    merged.pets.push(out);
    seen.add(sp.id);
  }
  for (const dp of dst.pets || []) if (dp && typeof dp.id === 'string' && !seen.has(dp.id)) merged.pets.push(structuredClone(dp));
  return merged;
}

/** 校验已装进 pet/ 的文件是否齐全。只读，不改任何东西。 */
export function verifyInstalled({ petDir, pluginDir, bundledPets = BUNDLED_PETS } = {}) {
  const dirs = defaultDirs();
  const pDir = petDir || dirs.petDir;
  const plDir = pluginDir || dirs.pluginDir;
  const installed = readJsonc(join(plDir, 'installed.json'));
  const kinds = discoverKinds(bundledPets);
  const missing = [];
  const modified = [];
  let expectedFiles = 0;
  for (const kind of kinds) {
    const relCfg = `${kind}-config.json`;
    const cfgPath = join(pDir, relCfg);
    expectedFiles += 1;
    if (!existsSync(cfgPath)) { missing.push(relCfg); }
    else if (!readJsonc(cfgPath)) { missing.push(relCfg + '（无法解析）'); }
    const srcAnim = join(bundledPets, `${kind}-animation`);
    let files = [];
    try { files = readdirSync(srcAnim); } catch { files = []; }
    for (const file of files) {
      const rel = `${kind}-animation/${file}`;
      expectedFiles += 1;
      if (!existsSync(join(pDir, kind + '-animation', file))) missing.push(rel);
    }
  }
  const manifest = installed && installed.files && typeof installed.files === 'object' ? installed.files : {};
  for (const [rel, hash] of Object.entries(manifest)) {
    const p = join(pDir, ...rel.split('/'));
    if (existsSync(p)) {
      try { if (sha256File(p) !== hash && !missing.includes(rel)) modified.push(rel); } catch { /* ignore */ }
    }
  }
  return {
    ok: kinds.length > 0 && missing.length === 0,
    version: installed?.version || null,
    kinds: kinds.length,
    files: expectedFiles,
    missing,
    modified: modified.slice(0, 50),
    at: nowIso(),
  };
}

/**
 * 把自带的衣服包装进 pet/，可重复执行：
 * - 缺的配置/素材补上；
 * - 配置做「新字段 + 保留用户 name/display/position」合并；
 * - 素材以包里的版本为准；若本地和上次装的不同（用户改过），先备份到
 *   <pluginDir>/backup/<时间戳>/ 再更新。
 * 返回统计，并把版本、每个文件 hash、完整性校验结果写进 installed.json。
 */
export function installPacks({ log = () => {}, petDir, pluginDir, bundledPets = BUNDLED_PETS, version = VERSION, backupStamp } = {}) {
  const dirs = defaultDirs();
  const pDir = petDir || dirs.petDir;
  const plDir = pluginDir || dirs.pluginDir;
  const res = { version, installed: [], updated: [], kept: [], copiedFiles: 0, updatedConfigs: 0, updatedAssets: 0, backedUp: 0, backupDir: '', files: 0, kinds: 0 };
  if (!existsSync(bundledPets)) { log('包里没有 pets/，跳过装机'); res.integrity = { ok: false, missing: ['pets/'], kinds: 0, files: 0 }; return res; }
  const prev = readJsonc(join(plDir, 'installed.json')) || {};
  const prevManifest = prev.files && typeof prev.files === 'object' ? prev.files : null;
  const stamp = backupStamp || nowIso().replace(/[:.]/g, '-');
  const backupRoot = join(plDir, 'backup', stamp);
  try { mkdirSync(pDir, { recursive: true }); } catch (err) { log('建不了 pet/ 目录：' + err.message); return res; }
  const manifest = {};
  for (const kind of discoverKinds(bundledPets)) {
    const srcCfgPath = join(bundledPets, `${kind}-config.json`);
    if (!existsSync(srcCfgPath)) continue;
    res.kinds += 1;
    const relCfg = `${kind}-config.json`;
    const dstCfgPath = join(pDir, relCfg);
    const srcCfg = readJsonc(srcCfgPath);
    if (!srcCfg) { log(`${relCfg} 读不了，跳过这套`); continue; }
    if (!existsSync(dstCfgPath)) {
      try { copyFileSync(srcCfgPath, dstCfgPath); res.installed.push(kind); } catch (err) { log(`复制 ${relCfg} 失败：${err.message}`); }
    } else {
      const dstCfg = readJsonc(dstCfgPath);
      if (!dstCfg) {
        // 旧配置坏了：备份后重新装一份，不直接覆盖丢证据
        try { mkdirSync(backupRoot, { recursive: true }); copyFileSync(dstCfgPath, join(backupRoot, relCfg + '.invalid')); res.backedUp += 1; } catch { /* ignore */ }
        try { copyFileSync(srcCfgPath, dstCfgPath); res.installed.push(kind); } catch (err) { log(`恢复 ${relCfg} 失败：${err.message}`); }
      } else {
        const merged = mergePackConfig(srcCfg, dstCfg);
        if (canonical(merged) !== canonical(dstCfg)) {
          try { writeFileSync(dstCfgPath, JSON.stringify(merged, null, 2) + '\n', 'utf8'); res.updatedConfigs += 1; res.updated.push(kind); }
          catch (err) { log(`更新 ${relCfg} 失败：${err.message}`); }
        } else if (!res.installed.includes(kind)) {
          res.kept.push(kind);
        }
      }
    }
    try { manifest[relCfg] = sha256File(dstCfgPath); } catch { /* 文件缺失时交给完整性校验报 */ }
    const srcAnim = join(bundledPets, `${kind}-animation`);
    if (!existsSync(srcAnim)) continue;
    const dstAnim = join(pDir, `${kind}-animation`);
    try { mkdirSync(dstAnim, { recursive: true }); } catch { continue; }
    for (const file of readdirSync(srcAnim)) {
      const rel = `${kind}-animation/${file}`;
      const srcFile = join(srcAnim, file);
      const dstFile = join(dstAnim, file);
      try {
        if (!existsSync(dstFile)) {
          copyFileSync(srcFile, dstFile);
          res.copiedFiles += 1;
          res.updatedAssets += 1;
        } else if (sha256File(dstFile) !== sha256File(srcFile)) {
          // 用户改过（和上次装的 hash 不同）→ 先备份，再同步成包里的新版本。
          // 从 v0.2.0 升级时旧 installed.json 没有逐文件 hash：无法判断改没改过，按「改过」处理，先备份。
          const prevHash = prevManifest ? prevManifest[rel] : undefined;
          if (prevHash === undefined || prevHash !== sha256File(dstFile)) {
            try {
              const bakPath = join(backupRoot, ...rel.split('/'));
              mkdirSync(dirname(bakPath), { recursive: true });
              copyFileSync(dstFile, bakPath);
              res.backedUp += 1;
            } catch (err) { log(`备份 ${rel} 失败：${err.message}`); }
          }
          copyFileSync(srcFile, dstFile);
          res.updatedAssets += 1;
        }
      } catch (err) { log(`复制 ${rel} 失败：${err.message}`); }
      try { manifest[rel] = sha256File(dstFile); } catch { /* ignore */ }
    }
  }
  res.files = Object.keys(manifest).length;
  res.backupDir = res.backedUp ? backupRoot : '';
  const writeInstalled = (integrity) => {
    try {
      mkdirSync(plDir, { recursive: true });
      writeFileSync(join(plDir, 'installed.json'), JSON.stringify({
        version, at: nowIso(), installed: res.installed, updated: res.updated, kept: res.kept,
        copiedFiles: res.copiedFiles, updatedConfigs: res.updatedConfigs, updatedAssets: res.updatedAssets,
        backedUp: res.backedUp, backupDir: res.backupDir, files: manifest, integrity,
      }, null, 2) + '\n', 'utf8');
    } catch { /* 状态文件写不了不影响使用 */ }
  };
  // 先把新 manifest 写进去，再算完整性（这样 modified 只反映安装后的真实差异）
  writeInstalled(null);
  const integrity = verifyInstalled({ petDir: pDir, pluginDir: plDir, bundledPets });
  res.integrity = integrity;
  writeInstalled(integrity);
  if (res.installed.length) {
    log(`新装 ${res.installed.length} 套（${res.installed.join('、')}），补了 ${res.copiedFiles} 个素材文件；重启 DSH 一次后右键菜单才会扫到新衣服`);
  } else if (res.updatedConfigs || res.updatedAssets || res.backedUp) {
    log(`衣柜素材已同步到 v${version}：更新配置 ${res.updatedConfigs} 个、素材 ${res.updatedAssets} 个` + (res.backedUp ? `，已备份你改过的 ${res.backedUp} 个文件到 ${backupRoot}` : '') + (res.updated.length ? `（${res.updated.join('、')}）` : ''));
  } else if (res.kept.length) {
    log(`${res.kept.length} 套衣服配置齐全（保留你改过的名字/显示状态/位置）` + (res.copiedFiles ? `，补了 ${res.copiedFiles} 个缺失素材` : ''));
  }
  if (!integrity.ok) log('⚠ 衣柜文件不完整，缺：' + integrity.missing.slice(0, 8).join('、') + (integrity.missing.length > 8 ? '…' : ''));
  return res;
}

/** 当前状态：原版主宠的显示 + 各套衣服的显示情况（带 current 当前标记） */
export function readState({ petDir, mainConfig, bundledPets = BUNDLED_PETS } = {}) {
  const dirs = defaultDirs();
  const pDir = petDir || dirs.petDir;
  const mCfg = mainConfig || dirs.mainConfig;
  const main = readJsonc(mCfg);
  const mainPets = (main?.pets ?? []).filter((p) => p && typeof p.id === 'string' && p.id);
  const mainOrig = mainPets.map((p) => ({ id: p.id, display: p.display || 'desktop' }));
  const mainVisible = mainOrig.some((p) => p.display === 'desktop' || p.display === 'both');
  const mainDisplay = mainOrig.find((p) => p.display === 'desktop' || p.display === 'both')?.display || 'none';
  const packs = [];
  for (const kind of discoverKinds(bundledPets)) {
    const cfg = readJsonc(join(pDir, `${kind}-config.json`));
    for (const p of cfg?.pets ?? []) {
      if (p && typeof p.id === 'string' && p.id) {
        const name = p.name || kind;
        const short = name.replace(/^花生[·.]/, '');
        packs.push({ kind, id: p.id, name, short, display: p.display || 'none', current: p.display === 'desktop' || p.display === 'both' });
      }
    }
  }
  return { mainOrig, mainDisplay, mainVisible, packs };
}

function packBaseLabel(pack) {
  let label = '花生衣柜：' + String(pack.short || pack.name || pack.kind || pack.id).replace(/^花生[·.]/, '');
  // 留出「 ✔当前」4 个字符，保证整条菜单不超过 dsh-pet 的 32 字符上限
  if (label.length > 28) label = label.slice(0, 27) + '…';
  return label;
}

/**
 * 生成右键菜单项。dsh-pet 的菜单是扁平列表（最多 20 项、每项 ≤32 字）：
 * - 正常时：原版主宠 + 每套衣服，当前正在显示的那项后缀「 ✔当前」；
 * - 切换中：只返回一个「花生衣柜：切换中…」（锁住菜单，防止连点重复提交）；
 * - 上次失败：末尾多一个「⚠ 上次切换失败，点此重试」。
 */
export function buildEntries(st, { busy = false, error = null } = {}) {
  if (busy) return [{ kind: 'busy', label: BUSY_LABEL }];
  const entries = [];
  if (st.mainOrig.length) entries.push({ kind: 'main', id: st.mainOrig[0].id, name: '原版主宠', baseLabel: MAIN_LABEL, current: Boolean(st.mainVisible) });
  for (const p of st.packs) entries.push({ kind: p.kind, id: p.id, name: p.name, baseLabel: packBaseLabel(p), current: Boolean(p.current) });
  const out = entries.map((e) => ({ ...e, label: e.baseLabel + (e.current ? ' ✔当前' : '') }));
  if (error) out.push({ kind: 'retry', label: RETRY_LABEL, name: '重试' });
  return out;
}

export function stateMap(st) {
  const map = {};
  for (const m of st.mainOrig || []) map[m.id] = m.display || 'none';
  for (const p of st.packs || []) map[p.id] = p.display || 'none';
  return map;
}
export function stateMatches(st, desired) {
  const cur = stateMap(st);
  for (const d of desired) if ((cur[d.id] || 'none') !== d.display) return false;
  return true;
}
export function stateEquals(st, expected) {
  const cur = stateMap(st);
  const keys = new Set([...Object.keys(cur), ...Object.keys(expected)]);
  for (const k of keys) if ((cur[k] || 'none') !== (expected[k] || 'none')) return false;
  return true;
}

/** 计算一次换装要写入的所有显示状态（一次只有一个在显示，其余都 none）。 */
export function planSwitch(st, entry) {
  const show = st.mainVisible ? (st.mainDisplay === 'both' ? 'both' : 'desktop') : 'desktop';
  const desired = [];
  if (entry.kind === 'main') {
    for (const m of st.mainOrig) desired.push({ id: m.id, display: (m.display === 'desktop' || m.display === 'both') ? m.display : 'desktop' });
    for (const p of st.packs) desired.push({ id: p.id, display: 'none' });
    return desired;
  }
  for (const m of st.mainOrig) desired.push({ id: m.id, display: 'none' });
  for (const p of st.packs) desired.push({ id: p.id, display: p.id === entry.id ? show : 'none' });
  return desired;
}

/**
 * 执行一次「事务型」换装：
 * 写入全部显示状态 → 等一会重新读配置校验（重试 verifyTries 次）→
 * 任一步失败就按 before 的状态全部回滚，再读一次确认回滚成功。
 * api: { setDisplay(id, display) -> {ok,...} }；read: () => 当前 readState()。
 */
export async function switchWithRollback({ api, read, entry, log = () => {}, verifyTries = 5, delayMs = 120 }) {
  const before = read();
  const beforeMap = stateMap(before);
  const desired = planSwitch(before, entry);
  const result = { ok: false, changed: 0, message: '', rolledBack: false };
  const failStep = (d, r) => `${d.id}→${d.display}：${(r && (r.message || r.reason)) || '写入失败'}`;
  try {
    const errors = [];
    for (const d of desired) {
      let r;
      try { r = await api.setDisplay(d.id, d.display); } catch (e) { r = { ok: false, message: e && e.message ? e.message : String(e) }; }
      if (!r || r.ok === false) errors.push(failStep(d, r));
    }
    if (errors.length) throw new Error(errors.join('；'));
    let after = null;
    let matched = false;
    for (let i = 0; i < verifyTries; i += 1) {
      await sleep(delayMs);
      after = read();
      if (stateMatches(after, desired)) { matched = true; break; }
    }
    if (!matched) {
      const cur = stateMap(after || {});
      const diff = desired.filter((d) => (cur[d.id] || 'none') !== d.display).map((d) => `${d.id} 应为 ${d.display}，实际 ${cur[d.id] || 'none'}`);
      throw new Error('写入后校验没通过：' + diff.slice(0, 4).join('；'));
    }
    result.ok = true;
    result.changed = desired.length;
    log(`换装完成：${entry.name || entry.label}（${desired.length} 个显示状态已写入并校验通过）`);
    return result;
  } catch (err) {
    result.message = err && err.message ? err.message : String(err);
    // 回滚：把切换前每个宠物的 display 写回去，再读配置确认
    const rbErrors = [];
    for (const [id, display] of Object.entries(beforeMap)) {
      try {
        const r = await api.setDisplay(id, display);
        if (!r || r.ok === false) rbErrors.push(`${id}→${display}：${(r && (r.message || r.reason)) || '写入失败'}`);
      } catch (e) { rbErrors.push(`${id}→${display}：${e && e.message ? e.message : String(e)}`); }
    }
    await sleep(delayMs);
    let rbOk = false;
    try { rbOk = rbErrors.length === 0 && stateEquals(read(), beforeMap); } catch { rbOk = false; }
    result.rolledBack = rbOk;
    if (rbErrors.length) result.message += '；回滚写入失败：' + rbErrors.slice(0, 3).join('；');
    else if (!rbOk) result.message += '；回滚后读到的状态仍和切换前不一致';
    log(`换装失败并尝试回滚：${result.message}（回滚${rbOk ? '成功' : '未确认'}）`);
    return result;
  }
}

/** 候选的 dsh-pet 本地 API 地址：显式配置优先，其次按已知路由前缀逐个探。 */
export function candidatePetApis(port, env = process.env) {
  const explicit = String(env.HUASHENG_WARDROBE_PET_API || '').trim().replace(/\/+$/, '');
  if (explicit) return [explicit];
  const usePort = String(env.HUASHENG_WARDROBE_PET_PORT || '').trim() || String(port || '');
  const out = [];
  const prefix = String(env.HUASHENG_WARDROBE_PET_API_PREFIX || '').trim();
  if (prefix) {
    if (/^https?:\/\//i.test(prefix)) out.push(prefix.replace(/\/+$/, ''));
    else out.push(`http://127.0.0.1:${usePort}/${prefix.replace(/^\/+|\/+$/g, '')}`);
  }
  for (const fixed of ['/dsh-pet-7340', '/dsh-pet']) {
    const u = `http://127.0.0.1:${usePort}${fixed}`;
    if (!out.includes(u)) out.push(u);
  }
  return out;
}

export function makeApi(baseUrl, getCookie) {
  const call = async (path, { method = 'GET', body, timeoutMs = 8000 } = {}) => {
    const headers = {};
    const cookie = typeof getCookie === 'function' ? getCookie() : '';
    if (cookie) headers['cookie'] = cookie;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const res = await fetch(baseUrl + path, {
      method, headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    try { return JSON.parse(text); } catch { return { ok: false, raw: text.slice(0, 200) }; }
  };
  return {
    registerMenu: (labels) => call('/menu/item', { method: 'POST', body: { owner: OWNER, labels, target: 'both' } }),
    readEvents: (wait = 3000) => call(`/menu/events?owner=${encodeURIComponent(OWNER)}&wait=${wait}`),
    setDisplay: (id, display) => call('/pet-display', { method: 'POST', body: { id, display } }),
  };
}

export default {
  name: OWNER,
  apply(root) {
    dbg('apply called; DSH_HOME=' + process.env.DSH_HOME + ' version=' + VERSION);
    dbg('root keys: ' + Object.keys(root || {}).join(','));
    root.inject(['webServer'], (ctx) => {
      const port = ctx.webServer?.port;
      dbg('inject webServer fired; port=' + port + ' ctxkeys=' + Object.keys(ctx || {}).join(','));
      if (!port) { console.warn('[huasheng-wardrobe] 拿不到 webServer 端口，衣柜不可用'); return; }
      // 本机 DSH webserver 会给 API 加一层本地鉴权；这里和 dsh-pet 一样，取宿主带鉴权的入口 URL。
      // 冷启动时 plugin 的 webServer inject 可能早于入口 URL 就绪（entry-url 数组为空）；
      // 因此不要只解析一次，而是每次鉴权重试都重新向宿主询问。
      const baseOrigin = `http://127.0.0.1:${port}`;
      let origin = baseOrigin;
      const resolveAuthUrl = () => {
        try {
          let conn;
          try { conn = typeof ctx.get === 'function' ? ctx.get('connection') : undefined; } catch (e) { dbg('ctx.get connection err: ' + (e && e.message)); }
          if (conn && typeof conn.authenticatedUrl === 'function') {
            const u = conn.authenticatedUrl(baseOrigin);
            dbg('authUrl via connection: ' + String(u).replace(/token=[^&]+/gi, 'token=***'));
            return u;
          }
          const entries = [];
          ctx.emit(ctx.webServer, 'webserver/entry-url', baseOrigin, entries);
          dbg('entry-url entries: ' + JSON.stringify(entries).slice(0, 400));
          const open = entries.find((e) => e && e.open && e.url);
          return open ? open.url : '';
        } catch (e) { dbg('authUrl error: ' + (e && e.message ? e.message : String(e))); return ''; }
      };
      let cookie = '';
      const authenticate = async () => {
        if (cookie) return true;
        const authUrl = resolveAuthUrl();
        if (!authUrl) { dbg('authUrl 尚未就绪，稍后重试'); return false; }
        origin = authUrl;
        try {
          // 宿主的入口 URL 带一次性 token：访问它会下发 HttpOnly 会话 Cookie，之后的本地 API 请求带上它即可。
          const res = await fetch(origin, { redirect: 'manual', signal: AbortSignal.timeout(5000) });
          const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [res.headers.get('set-cookie')].filter(Boolean);
          cookie = setCookies.map((c) => String(c).split(';')[0]).filter(Boolean).join('; ');
          dbg('auth fetch status=' + res.status + ' cookies=' + (cookie ? cookie.split('=')[0] + '=***' : 'none'));
        } catch (e) { dbg('auth fetch error: ' + (e && e.message ? e.message : String(e))); }
        return Boolean(cookie);
      };
      const log = (s) => { console.log('[huasheng-wardrobe] ' + s); appendLog('log', s); };
      let stopped = false;
      ctx.effect(() => () => { stopped = true; });

      const probe = async (baseUrl) => {
        try {
          const res = await fetch(baseUrl + '/state', { headers: cookie ? { cookie } : undefined, signal: AbortSignal.timeout(3000) });
          if (!res.ok) return false;
          JSON.parse(await res.text());
          return true;
        } catch { return false; }
      };

      let api = null;
      let chosenBase = '';
      let started = false;

      const start = () => {
        if (started || !api) return;
        started = true;
        const dirs = defaultDirs();
        const pluginDir = dirs.pluginDir;
        let entries = []; // { label, kind, id, name }
        let busy = false;
        let queuedLabel = null;
        let lastError = null; // { entry, message, at }
        let unknownOwnerRetries = 0;

        const writeResult = (r) => {
          try { mkdirSync(pluginDir, { recursive: true }); writeFileSync(join(pluginDir, 'last-result.json'), JSON.stringify(r, null, 2) + '\n', 'utf8'); } catch { /* diagnostics only */ }
        };

        const registerRaw = async (labels) => {
          const r = await api.registerMenu(labels);
          if (r && r.ok === true) { log('菜单已注册：' + labels.join(' / ')); unknownOwnerRetries = 0; return true; }
          log('菜单注册失败：' + JSON.stringify(r).slice(0, 160));
          return false;
        };

        const refreshMenu = async () => {
          const st = readState();
          entries = buildEntries(st, { error: lastError });
          if (!entries.length) { log('没扫到可换的宠物，跳过注册'); return false; }
          return registerRaw(entries.map((e) => e.label));
        };

        const doSwitch = async (entry) => {
          if (busy) { queuedLabel = entry.label || null; return; }
          busy = true;
          try {
            await registerRaw([BUSY_LABEL]);
            log(`开始换装 → ${entry.name || entry.label}`);
            const r = await switchWithRollback({ api, read: () => readState(), entry, log });
            const at = nowIso();
            if (r.ok) {
              lastError = null;
              writeResult({ version: VERSION, at, ok: true, target: entry.name || entry.label, changed: r.changed });
            } else {
              lastError = { entry, message: r.message, at };
              writeResult({ version: VERSION, at, ok: false, target: entry.name || entry.label, message: r.message, rolledBack: Boolean(r.rolledBack) });
              log(`换装失败 → ${entry.name || entry.label}：${r.message}（${r.rolledBack ? '已回滚' : '回滚未确认'}；菜单里可点重试）`);
            }
          } catch (err) {
            const at = nowIso();
            const message = err && err.message ? err.message : String(err);
            lastError = { entry, message, at };
            writeResult({ version: VERSION, at, ok: false, target: entry.name || entry.label, message });
            log(`换装异常 → ${entry.name || entry.label}：${message}`);
          } finally {
            busy = false;
            try { await refreshMenu(); } catch (e) { log('刷新菜单失败：' + (e && e.message ? e.message : String(e))); }
            if (queuedLabel) {
              const q = queuedLabel; queuedLabel = null;
              const next = entries.find((e) => e.label === q && e.kind !== 'busy' && e.kind !== 'retry');
              if (next) setTimeout(() => { if (!stopped) doSwitch(next); }, 80);
            }
          }
        };

        const handleMenuClick = async (label) => {
          const found = entries.find((e) => e.label === label);
          if (!found) return;
          if (found.kind === 'busy') return;
          if (found.kind === 'retry') { if (!lastError) return; await doSwitch(lastError.entry); return; }
          await doSwitch(found);
        };

        const poll = async () => {
          if (stopped) return;
          try {
            const r = await api.readEvents(3000);
            if (r && r.reason === 'unknown-owner') {
              unknownOwnerRetries += 1;
              if (!busy && unknownOwnerRetries <= 20) { log('菜单登记丢了，重新注册'); await refreshMenu(); }
            }
            const events = (r && r.ok && r.events) || {};
            for (const [label, petId] of Object.entries(events)) {
              if (typeof petId !== 'string' || petId === '') continue;
              if (busy) { if (entries.some((e) => e.label === label)) queuedLabel = label; continue; }
              await handleMenuClick(label);
            }
          } catch { /* 下一轮再试 */ }
          if (!stopped) setTimeout(poll, 300);
        };

        refreshMenu()
          .catch((err) => log('注册异常：' + (err && err.message ? err.message : String(err))))
          .finally(() => { if (!stopped) poll(); });
      };

      // 探不到 dsh-pet 就什么都不做；宿主可能比 dsh-pet 晚就绪，所以重试几轮
      let tries = 0;
      const boot = async () => {
        if (stopped) return;
        if (!cookie && !(await authenticate())) { tries += 1; if (tries < 20) setTimeout(boot, 2000); return; }
        if (!api) {
          for (const base of candidatePetApis(port)) {
            if (await probe(base)) { chosenBase = base; api = makeApi(base, () => cookie); break; }
          }
          if (api) log(`已连接 dsh-pet：${chosenBase}`);
        }
        if (api && await probe(chosenBase)) {
          if (!started) {
            const dirs = defaultDirs();
            log(`花生衣柜 v${VERSION} 启动（素材 ${dirs.petDir}）`);
            const inst = installPacks({ petDir: dirs.petDir, pluginDir: dirs.pluginDir, bundledPets: BUNDLED_PETS, log });
            if (!inst.integrity?.ok) log('⚠ 衣柜素材不完整，可重新运行一键安装修复：' + (inst.integrity?.missing || []).slice(0, 5).join('、'));
          }
          start();
          return;
        }
        tries += 1;
        if (tries === 1) log('暂时没探到 dsh-pet，稍后重试…');
        if (tries < 20) setTimeout(boot, 2000);
        else log('没检测到 dsh-pet（/dsh-pet-7340/state 不可用）——先把 dsh-pet 装进同一个 profile，huasheng-wardrobe 才会工作（也可用 HUASHENG_WARDROBE_PET_API 指定地址）');
      };
      boot();
    });
  },
};
