# -*- coding: utf-8 -*-
"""Assemble 花生衣柜-0.4.0-一键安装包.zip from the built tgz + installer + docs."""
from pathlib import Path
import shutil, zipfile, hashlib

W = Path(r"C:\Users\Admin\Documents\deepseek-harness\default-workspace\dafeiyu\huasheng-wardrobe")
ST = W / "_zip_v040"
if ST.exists(): shutil.rmtree(ST)
(ST / "docs").mkdir(parents=True)
(ST / "installer").mkdir()

def put(src, dst):
    shutil.copy2(src, dst)

put(W / "huasheng-wardrobe-0.4.0.tgz", ST / "installer" / "huasheng-wardrobe-0.4.0.tgz")
put(W / "README.md", ST / "README.md")
put(W / "docs" / "安装说明.md", ST / "docs" / "安装说明.md")
for n in ("install.ps1", "uninstall.ps1", "profile-bundles.mjs", "一键安装.cmd", "一键卸载.cmd"):
    put(W / "installer" / n, ST / "installer" / n)

# Root-level launchers: point into installer\ (v0.3.1's root launchers pointed at missing files)
root_install = "@echo off\r\nchcp 65001 >nul\r\ntitle 花生衣柜 · 一键安装\r\npowershell -NoProfile -ExecutionPolicy Bypass -File \"%~dp0installer\\install.ps1\" %*\r\necho.\r\npause\r\n"
root_uninstall = "@echo off\r\nchcp 65001 >nul\r\ntitle 花生衣柜 · 一键卸载\r\npowershell -NoProfile -ExecutionPolicy Bypass -File \"%~dp0installer\\uninstall.ps1\" %*\r\necho.\r\npause\r\n"
for name, text in (("一键安装.cmd", root_install), ("一键卸载.cmd", root_uninstall)):
    (ST / name).write_bytes(b"\xef\xbb\xbf" + text.encode("utf-8"))

readme_txt = """花生衣柜 v0.4.0 · 一键安装包

怎么装：
  1. 先把整个 zip 解压到一个普通文件夹（别在压缩包里直接点）。
  2. 双击「一键安装.cmd」（根目录的，或 installer 里的，都行），等窗口显示「装好啦」。
  3. 完全退出 DSH 再重新打开。第一次装通常要开 1~2 次 DSH
     （第一次把八套衣服铺进桌宠目录，第二次 dsh-pet 才扫到菜单）。
  4. 右键桌面上的桌宠 → 更多 → 「花生衣柜：…」点一套就换。
     当前那套带 ✔当前；失败会自动回滚并出现「⚠ 上次切换失败，点此重试」。

怎么卸：
  双击「一键卸载.cmd」，再完全退出 DSH 重新打开。
  卸载不删你的桌宠和八套衣服配置。

v0.4.0 新装：魔法小魔女、向日葵田园装（各 12 段）；
           雪夜红装、星夜礼服补齐到 12 段。八套全部 12 段完整动画，菜单 9 项。

前提：这个 DSH 里装了 dsh-pet 桌宠；电脑有 Node.js 和 pnpm。
  （没有 pnpm 的话，在 PowerShell 里运行：npm install -g pnpm）
详细说明与排障：安装包内 README.md 的「一键安装」「已知限制」和 docs/安装说明.md。
"""
(ST / "安装说明.txt").write_bytes(b"\xef\xbb\xbf" + readme_txt.replace("\r\n", "\n").replace("\n", "\r\n").encode("utf-8"))

out = W / "dist" / "花生衣柜-0.4.0-一键安装包.zip"
if out.exists(): out.unlink()
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for p in sorted(ST.rglob("*")):
        if p.is_file():
            rel = p.relative_to(ST).as_posix()
            z.write(p, rel)
print("zip", out, out.stat().st_size, hashlib.sha256(out.read_bytes()).hexdigest())
with zipfile.ZipFile(out) as z:
    for i in z.infolist():
        print(f"  {i.filename}  {i.file_size}")
print("zip test:", z.testzip())

