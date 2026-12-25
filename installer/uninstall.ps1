#requires -Version 5.1
<#
花生衣柜 · 一键卸载
只移除插件本身（node_modules\huasheng-wardrobe、bundles 里的条目、装进 profile 的 tgz）。
不删：~/.dsh/dsh-pet 的桌宠、四套衣服配置、~/.dsh/huasheng-wardrobe 状态；
所以想留着衣裳以后装回来，随便卸。
#>
[CmdletBinding()]
param(
  [string]$ProfileDir = ''
)

$ErrorActionPreference = 'Stop'
function Say([string]$m) { Write-Host $m }
function Fail([string]$m) { Write-Host ''; Write-Host ('[×] ' + $m) -ForegroundColor Red; exit 1 }

function Resolve-ProfileDir([string]$given) {
  if ($given) { if (-not (Test-Path (Join-Path $given 'package.json'))) { Fail ('指定目录没有 package.json：' + $given) }; return (Resolve-Path $given).Path }
  $dshHome = $env:DSH_HOME; if (-not $dshHome) { $dshHome = Join-Path $env:USERPROFILE '.dsh' }
  $profiles = Join-Path $dshHome 'profiles'
  $desktop = Join-Path $profiles 'desktop'
  if (Test-Path (Join-Path $desktop 'package.json')) { return (Resolve-Path $desktop).Path }
  $dirs = @()
  if (Test-Path $profiles) { $dirs = @(Get-ChildItem -LiteralPath $profiles -Directory -ErrorAction SilentlyContinue | Where-Object { Test-Path (Join-Path $_.FullName 'package.json') }) }
  if ($dirs.Count -eq 1) { return $dirs[0].FullName }
  Fail '没找到 DSH profile，请用 -ProfileDir 指定。'
}

function Find-Pnpm {
  foreach ($name in @('pnpm.cmd', 'pnpm.exe', 'pnpm')) { $c = Get-Command $name -ErrorAction SilentlyContinue; if ($c) { return $c.Source } }
  foreach ($p in @((Join-Path $env:APPDATA 'npm\pnpm.cmd'), (Join-Path $env:LOCALAPPDATA 'pnpm\pnpm.exe'), (Join-Path $env:ProgramFiles 'nodejs\pnpm.cmd'))) { if (Test-Path -LiteralPath $p) { return $p } }
  return ''
}
function Find-Node {
  $c = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  foreach ($p in @((Join-Path $env:ProgramFiles 'nodejs\node.exe'), (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe'))) { if (Test-Path -LiteralPath $p) { return $p } }
  return ''
}

try {
  Write-Host ''
  Write-Host '====================================================' -ForegroundColor Cyan
  Write-Host '  花生衣柜 · 一键卸载' -ForegroundColor Cyan
  Write-Host '====================================================' -ForegroundColor Cyan
  Write-Host ''
  $profileDir = Resolve-ProfileDir $ProfileDir
  $node = Find-Node
  if (-not $node) { Fail '没找到 node.exe，没法安全修改 profile。' }
  $helper = Join-Path $PSScriptRoot 'profile-bundles.mjs'
  if (-not (Test-Path -LiteralPath $helper)) { Fail ('安装包缺文件：' + $helper + '。') }
  Say ('→ DSH profile：' + $profileDir)

  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $backupDir = Join-Path $profileDir ('backup-huasheng-wardrobe-uninstall-' + $stamp)
  New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
  foreach ($f in @('package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'cordis.patch.yml')) {
    $src = Join-Path $profileDir $f
    if (Test-Path -LiteralPath $src) { Copy-Item -LiteralPath $src -Destination (Join-Path $backupDir $f) -Force }
  }
  Say ('→ 已备份卸载前的配置到：' + $backupDir)

  $pnpm = Find-Pnpm
  $removedByPnpm = $false
  if ($pnpm) {
    Write-Host '→ 正在用 pnpm 移除 huasheng-wardrobe…（请稍等）'
    $oldEap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $code = 1
    try {
      Push-Location -LiteralPath $profileDir
      & $pnpm remove huasheng-wardrobe --reporter=append-only 2>&1 | ForEach-Object { Write-Host ('   ' + $_) }
      $code = $LASTEXITCODE
    } finally { Pop-Location; $ErrorActionPreference = $oldEap }
    if ($code -eq 0) { $removedByPnpm = $true } else { Write-Host '   （pnpm remove 没成功，改用文件方式清理）' -ForegroundColor Yellow }
  } else {
    Write-Host '   （没找到 pnpm，改用文件方式清理）' -ForegroundColor Yellow
  }

  & $node $helper remove $profileDir huasheng-wardrobe | ForEach-Object { Write-Host ('   ' + $_) }
  if ($LASTEXITCODE -ne 0) { Fail ('改 profile/package.json 失败（退出码 ' + $LASTEXITCODE + '）。备份在：' + $backupDir) }

  $plugDir = Join-Path $profileDir 'node_modules\huasheng-wardrobe'
  if (Test-Path -LiteralPath $plugDir) {
    if ($removedByPnpm) { Write-Host ('   node_modules 里还留着 huasheng-wardrobe（可手动删）：' + $plugDir) -ForegroundColor Yellow }
    else {
      try { Remove-Item -LiteralPath $plugDir -Recurse -Force -ErrorAction Stop; Say '   已删除 node_modules\huasheng-wardrobe' }
      catch { Fail ('删 node_modules\huasheng-wardrobe 失败：' + $_.Exception.Message + '（可手删这个目录再重试）') }
    }
  } else { Say '   node_modules\huasheng-wardrobe 已经不在了' }

  Get-ChildItem -LiteralPath $profileDir -Filter 'huasheng-wardrobe-*.tgz' -File -ErrorAction SilentlyContinue | ForEach-Object {
    Move-Item -LiteralPath $_.FullName -Destination (Join-Path $backupDir $_.Name) -Force
    Say ('   已把安装包副本挪到备份：' + $_.Name)
  }

  $pkg = Get-Content -LiteralPath (Join-Path $profileDir 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json
  $still = $false
  if ($pkg.dsh -and $pkg.dsh.profile -and $pkg.dsh.profile.bundles) { if (@($pkg.dsh.profile.bundles) -contains 'huasheng-wardrobe') { $still = $true } }
  if ($still) { Fail 'bundle 还在 package.json 里，请把备份和这段输出发给花生。' }

  Write-Host ''
  Write-Host '====================================================' -ForegroundColor Green
  Write-Host '  卸好啦。' -ForegroundColor Green
  Write-Host '====================================================' -ForegroundColor Green
  Write-Host ''
  Write-Host '  完全退出 DSH 再重开，菜单里就不会再有「花生衣柜：…」了。'
  Write-Host '  桌宠本身、四套衣服的配置、~/.dsh/huasheng-wardrobe 都留着，没删。'
  Write-Host ('  备份保存在：' + $backupDir)
  Write-Host ''
  exit 0
} catch {
  Write-Host ''
  Write-Host ('[×] 卸载时出错了：' + $_.Exception.Message) -ForegroundColor Red
  Write-Host '    请把上面的错误截图发给花生。'
  exit 1
}
