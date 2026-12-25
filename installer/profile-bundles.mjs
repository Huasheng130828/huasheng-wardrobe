// 花生衣柜安装辅助：只改 profile/package.json 的 bundles 列表（和卸载时的依赖项），
// 其余字段原样保留，让升级/卸载不必手改 JSON。
import fs from 'node:fs';
import path from 'node:path';

const [, , cmd, profileDir, bundle = 'huasheng-wardrobe'] = process.argv;
if (!cmd || !profileDir) {
  console.error('用法：node profile-bundles.mjs <add|remove> <profile目录> [bundle名]');
  process.exit(2);
}
const file = path.join(profileDir, 'package.json');
let pkg;
try {
  pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch (e) {
  console.error('读 package.json 失败：' + e.message);
  process.exit(1);
}
if (!pkg || typeof pkg !== 'object') {
  console.error('package.json 不是对象');
  process.exit(1);
}
if (!pkg.dsh || typeof pkg.dsh !== 'object') pkg.dsh = {};
if (!pkg.dsh.profile || typeof pkg.dsh.profile !== 'object') pkg.dsh.profile = {};
const list = Array.isArray(pkg.dsh.profile.bundles) ? pkg.dsh.profile.bundles : [];

if (cmd === 'add') {
  if (!list.includes(bundle)) list.push(bundle);
  pkg.dsh.profile.bundles = list;
} else if (cmd === 'remove') {
  const i = list.indexOf(bundle);
  if (i >= 0) list.splice(i, 1);
  pkg.dsh.profile.bundles = list;
  if (pkg.dependencies && typeof pkg.dependencies === 'object') delete pkg.dependencies[bundle];
  if (pkg.devDependencies && typeof pkg.devDependencies === 'object') delete pkg.devDependencies[bundle];
  if (pkg.optionalDependencies && typeof pkg.optionalDependencies === 'object') delete pkg.optionalDependencies[bundle];
} else {
  console.error('未知命令：' + cmd);
  process.exit(2);
}
fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
console.log(cmd === 'add' ? 'bundle 已加入：' + bundle : 'bundle 已移除：' + bundle);
