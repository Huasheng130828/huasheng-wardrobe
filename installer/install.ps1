#requires -Version 5.1
<#
花生衣柜 · 一键安装
用法（一般不用手动敲，双击「一键安装.cmd」即可）：
  powershell -NoProfile -ExecutionPolicy Bypass -File installer\install.ps1
可选参数：
  -ProfileDir "C:\Users\你\.dsh\profiles\desktop"   手动指定 profile（默认自动找 desktop）
  -TgzPath "...\huasheng-wardrobe-0.4.0.tgz"        手动指定安装包（默认找脚本旁边的 tgz）
#>
[CmdletBinding()]
param(
  [string]$ProfileDir = '',
  [string]$TgzPath = ''
)

$ErrorActionPreference = 'Stop'

function Say([string]$m) { Write-Host $m }
function Fail([string]$m) {
  Write-Host ''
  Write-Host ('[×] ' + $m) -ForegroundColor Red
  exit 1
}

function Resolve-ProfileDir([string]$given) {
  if ($given) {
    if (-not (Test-Path (Join-Path $given 'package.json'))) { Fail ('指定的 profile 目录里没有 package.json：' + $given) }
    return (Resolve-Path $given).Path
  }
  $dshHome = $env:DSH_HOME
  if (-not $dshHome) { $dshHome = Join-Path $env:USERPROFILE '.dsh' }
  $profiles = Join-Path $dshHome 'profiles'
  $desktop = Join-Path $profiles 'desktop'
  if (Test-Path (Join-Path $desktop 'package.json')) { return (Resolve-Path $desktop).Path }
  $dirs = @()
  if (Test-Path $profiles) {
    $dirs = @(Get-ChildItem -LiteralPath $profiles -Directory -ErrorAction SilentlyContinue | Where-Object { Test-Path (Join-Path $_.FullName 'package.json') })
  }
  if ($dirs.Count -eq 1) { return $dirs[0].FullName }
  Fail ('没找到 DSH 的 desktop profile（找过 ' + $profiles + '）。请确认装过 DSH 桌面版；或加参数 -ProfileDir "你的 profile 路径"。')
}

function Resolve-Tgz([string]$given) {
  if ($given) {
    if (-not (Test-Path -LiteralPath $given)) { Fail ('指定的安装包不存在：' + $given) }
    return (Resolve-Path -LiteralPath $given).Path
  }
  $here = $PSScriptRoot
  $patterns = @(
    (Join-Path $here 'huasheng-wardrobe-*.tgz'),
    (Join-Path (Split-Path $here -Parent) 'huasheng-wardrobe-*.tgz'),
    (Join-Path (Get-Location).Path 'huasheng-wardrobe-*.tgz')
  )
  foreach ($pat in $patterns) {
    $hit = Get-ChildItem -Path $pat -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($hit) { return $hit.FullName }
  }
  Fail ('没找到安装包 huasheng-wardrobe-*.tgz。请把整个「一键安装包」压缩包解压后再运行，别只在压缩包里双击。')
}

function Find-Pnpm {
  foreach ($name in @('pnpm.cmd', 'pnpm.exe', 'pnpm')) {
    $c = Get-Command $name -ErrorAction SilentlyContinue
    if ($c) { return $c.Source }
  }
  $cands = @(
    (Join-Path $env:APPDATA 'npm\pnpm.cmd'),
    (Join-Path $env:LOCALAPPDATA 'pnpm\pnpm.exe'),
    (Join-Path $env:ProgramFiles 'nodejs\pnpm.cmd')
  )
  foreach ($p in $cands) { if (Test-Path -LiteralPath $p) { return $p } }
  return ''
}

function Find-Node {
  $c = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  foreach ($p in @((Join-Path $env:ProgramFiles 'nodejs\node.exe'), (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe'))) {
    if (Test-Path -LiteralPath $p) { return $p }
  }
  return ''
}

try {
  Write-Host ''
  Write-Host '====================================================' -ForegroundColor Cyan
  Write-Host '  花生衣柜 · 一键安装' -ForegroundColor Cyan
  Write-Host '  给 dsh-pet 桌宠换装的菜单小插件' -ForegroundColor DarkCyan
  Write-Host '====================================================' -ForegroundColor Cyan
  Write-Host ''

  $profileDir = Resolve-ProfileDir $ProfileDir
  $tgz = Resolve-Tgz $TgzPath
  $tgzName = [IO.Path]::GetFileName($tgz)
  if ($tgzName -notmatch '^huasheng-wardrobe-(\d+\.\d+\.\d+)\.tgz$') { Fail ('安装包文件名不对：' + $tgzName + '（应为 huasheng-wardrobe-0.4.0.tgz）') }
  $expectedVersion = $Matches[1]
  Say ('→ DSH profile：' + $profileDir)
  Say ('→ 安装包：' + $tgzName + '（v' + $expectedVersion + '）')

  $pkgFile = Join-Path $profileDir 'package.json'
  $pkg = $null
  try { $pkg = Get-Content -LiteralPath $pkgFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch { Fail ('profile/package.json 读不出来：' + $_.Exception.Message) }
  $hasPet = $false
  if ($pkg.dependencies -and $pkg.dependencies.PSObject.Properties.Name -contains 'dsh-pet') { $hasPet = $true }
  if ($pkg.dsh -and $pkg.dsh.profile -and $pkg.dsh.profile.bundles -and (@($pkg.dsh.profile.bundles) -contains 'dsh-pet')) { $hasPet = $true }
  if (Test-Path (Join-Path $profileDir 'node_modules\dsh-pet\package.json')) { $hasPet = $true }
  if (-not $hasPet) { Fail '这个 DSH 里没找到 dsh-pet（桌宠）。请先在 DSH 的「插件市场」装好 dsh-pet，再运行本安装包。' }

  $pnpm = Find-Pnpm
  if (-not $pnpm) { Fail '没找到 pnpm。请先装好 Node.js（会被 DSH 自带或从 nodejs.org 装），然后在 PowerShell 里运行：npm install -g pnpm，再双击「一键安装.cmd」。' }
  $node = Find-Node
  if (-not $node) { Fail '没找到 node.exe。请先装 Node.js，再重试。' }
  Say ('→ 使用 pnpm：' + $pnpm)

  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $backupDir = Join-Path $profileDir ('backup-huasheng-wardrobe-' + $stamp)
  New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
  foreach ($f in @('package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'cordis.patch.yml')) {
    $src = Join-Path $profileDir $f
    if (Test-Path -LiteralPath $src) { Copy-Item -LiteralPath $src -Destination (Join-Path $backupDir $f) -Force }
  }
  $oldPluginPkg = Join-Path $profileDir 'node_modules\huasheng-wardrobe\package.json'
  if (Test-Path -LiteralPath $oldPluginPkg) { Copy-Item -LiteralPath $oldPluginPkg -Destination (Join-Path $backupDir 'old-plugin-package.json') -Force }
  Say ('→ 已备份原来的 profile 配置到：' + $backupDir)

  $profileTgz = Join-Path $profileDir $tgzName
  if ([IO.Path]::GetFullPath($tgz) -ne [IO.Path]::GetFullPath($profileTgz)) { Copy-Item -LiteralPath $tgz -Destination $profileTgz -Force }

  Say ''
  Say '→ 正在安装插件和八套衣服素材，可能要等 10~60 秒（看网速），请别关窗口…'
  $oldEap = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  $code = 1
  try {
    Push-Location -LiteralPath $profileDir
    & $pnpm add ('file:./' + $tgzName) --reporter=append-only 2>&1 | ForEach-Object { Write-Host ('   ' + $_) }
    $code = $LASTEXITCODE
  } finally {
    Pop-Location
    $ErrorActionPreference = $oldEap
  }
  if ($code -ne 0) { Fail ('pnpm add 失败了（退出码 ' + $code + '）。原有配置没删，备份在：' + $backupDir + '。把红色错误截图发给花生。') }

  $instPkgFile = Join-Path $profileDir 'node_modules\huasheng-wardrobe\package.json'
  if (-not (Test-Path -LiteralPath $instPkgFile)) { Fail ('安装后没找到 node_modules\huasheng-wardrobe\package.json。备份在：' + $backupDir) }
  $inst = Get-Content -LiteralPath $instPkgFile -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($inst.version -ne $expectedVersion) { Fail ('安装后的版本不对：' + $inst.version + '（期望 ' + $expectedVersion + '）。备份在：' + $backupDir) }
  $assetCount = @(Get-ChildItem -LiteralPath (Join-Path $profileDir 'node_modules\huasheng-wardrobe\pets') -Directory -ErrorAction SilentlyContinue).Count
  if ($assetCount -lt 4) { Fail ('安装后的衣服素材不完整（只找到 ' + $assetCount + ' 套）。备份在：' + $backupDir) }
  Say ('→ 插件文件已就位（v' + $inst.version + '，' + $assetCount + ' 套素材）')

  $helper = Join-Path $PSScriptRoot 'profile-bundles.mjs'
  if (-not (Test-Path -LiteralPath $helper)) { Fail ('安装包缺文件：' + $helper + '。请重新解压整个一键安装包。') }
  & $node $helper add $profileDir huasheng-wardrobe | ForEach-Object { Write-Host ('   ' + $_) }
  if ($LASTEXITCODE -ne 0) { Fail ('写 profile bundles 失败（退出码 ' + $LASTEXITCODE + '）。备份在：' + $backupDir) }
  $pkg2 = Get-Content -LiteralPath $pkgFile -Raw -Encoding UTF8 | ConvertFrom-Json
  if (-not ($pkg2.dsh -and $pkg2.dsh.profile -and (@($pkg2.dsh.profile.bundles) -contains 'huasheng-wardrobe'))) { Fail 'bundle 没写进 package.json，请把这段输出发给花生。' }

  Write-Host ''
  Write-Host '====================================================' -ForegroundColor Green
  Write-Host ('  装好啦！花生衣柜 v' + $expectedVersion) -ForegroundColor Green
  Write-Host '====================================================' -ForegroundColor Green
  Write-Host ''
  Write-Host '接下来只差最后一步：'
  Write-Host '  1. 完全退出 DSH（托盘图标右键 → 退出；不行就用任务管理器结束 DeepSeek Harness）'
  Write-Host '  2. 重新打开 DSH：第一次启动插件会把八套衣服铺到桌宠目录（dsh-pet 要下次启动才扫到，所以第一次装通常要开 1~2 次 DSH）'
  Write-Host '  3. 右键桌面上的桌宠 → 菜单里多出「花生衣柜：…」——点「学院装 / 汉服 / 小鲸鱼睡衣 / 雪夜红装 / 蓝卫衣运动装 / 星夜礼服 / 原版主宠」就能换装'
  Write-Host '     当前穿的那套后面会带「✔当前」；换装失败会自动回滚，并在菜单里出现「⚠ 上次切换失败，点此重试」。'
  Write-Host ''
  Write-Host ('备份保存在：' + $backupDir)
  Write-Host '想卸载：双击「一键卸载.cmd」（衣服配置会留着，不会删你的桌宠）'
  Write-Host ''
  exit 0
} catch {
  Write-Host ''
  Write-Host ('[×] 安装时出错了：' + $_.Exception.Message) -ForegroundColor Red
  Write-Host '    没有自动改成功的配置不会硬写。请把上面的错误截图发给花生。'
  exit 1
}
