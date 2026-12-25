# 花生衣柜 · huasheng-wardrobe 🐟👗

给 [dsh-pet](https://github.com/PC2005-cloud/dsh-pet) 桌宠加一个右键菜单「**花生衣柜**」：点一下，整套衣服 + 动画一起换；「原版主宠」一键切回。

当前版本：**v0.4.0**（2026-12-26）· 已上 GitHub：[Huasheng130828/huasheng-wardrobe](https://github.com/Huasheng130828/huasheng-wardrobe) · [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 社区列表收录 PR 12-26 晚提交；还没上 npm。
适配：DSH desktop profile + dsh-pet 0.4.14（本机 Windows 实测）；其它版本/系统还没实测。

![八套上身预览](docs/previews/八套上身预览.png)

安装：从 [Releases](https://github.com/Huasheng130828/huasheng-wardrobe/releases) 下载 v0.4.0 的一键安装包 zip；源码与手动安装见下文。

## 八套衣服（4 套原版重绘 + 4 套 AI 动画；每套 12 段完整动画）

| 菜单里的名字 | 衣服 | 随包动画 |
|---|---|---|
| 学院装 | 白衬衫、深蓝领结、百褶裙、中筒袜 | 12 段（待机 + 5 个点击回应 + 6 个工作状态） |
| 汉服 | 淡青国风汉服、小鲸鱼香囊 | 12 段 |
| 小鲸鱼睡衣 | 奶白毛绒连体睡衣、小鲸鱼兜帽 | 12 段 |
| 蓝卫衣运动装 | 浅蓝连帽卫衣、鲸鱼发带、白短裤 | 12 段 |
| 雪夜红装 | 酒红贝雷帽、毛绒短斗篷、红黑格纹裙、酒红短靴 | 12 段（AI 动画，v0.4.0 补齐） |
| 星夜礼服 | 深蓝星空礼服、金色小皇冠、星点裙摆 | 12 段（AI 动画，v0.4.0 补齐） |
| 魔法小魔女 | 深紫尖顶帽、星星斗篷、小月亮胸针、紫黑百褶裙 | 12 段（AI 动画） |
| 向日葵田园装 | 草帽、奶油色田园裙、向日葵小围裙、小斜挎包 | 12 段（AI 动画） |
| 原版主宠 | dsh-pet 自带的女仆装 | 不替换，只切回原样 |

只换外观和动作，不改桌宠名字；不动 dsh-pet 代码；不删你原来的宠物包。预览图是从随包 webm 里抽的真实帧，动态请看 `docs/previews/四套换装-演示.gif`；原版对比见 `docs/previews/原版vs学院装.png`。

## 一键安装（Windows，推荐）

1. 从 [Releases](https://github.com/Huasheng130828/huasheng-wardrobe/releases) 下载 `huasheng-wardrobe-0.4.0-oneclick.zip` 并解压（不要在压缩包里面直接双击）。
2. 双击 **一键安装.cmd**。
3. 等窗口里出现「装好啦」，按提示**完全退出 DSH 再重开**。第一次装通常会开一两次：第一次插件把八套衣服铺进 `~/.dsh/dsh-pet/pet/`，dsh-pet 要下次启动才会读进菜单；第二次打开后右键桌宠，在「更多」里应能看到 9 个「花生衣柜：…」选项。
4. 卸载：双击 **一键卸载.cmd**，再重启 DSH。

前提：这个 DSH 里装了 `dsh-pet` 桌宠；电脑上有 Node.js 和 pnpm（一键安装会先检查，缺了会告诉你装哪条命令）。
一键安装做的事：备份 `package.json` / `pnpm-lock.yaml` 等 → 把 tgz 复制进 profile → `pnpm add file:./huasheng-wardrobe-0.4.0.tgz` → 自动把 `huasheng-wardrobe` 加进 `dsh.profile.bundles` → 检查版本和八套素材是否到位。
它**不会**替你重启 DSH，也不会改你的桌宠配置。

想直接从源码装：克隆本仓库后按 [docs/安装说明.md](docs/安装说明.md) 的手动步骤走；仓库根的 `package.json` 已声明 `dsh.bundle`（`cordis.patch.yml`），DSH 的插件安装入口可以按这个包来引导。

手动安装、换端口、排障、回滚：见 [docs/安装说明.md](docs/安装说明.md)。

## v0.4.0 新增：两套新装 + 四套 AI 动画补齐 12 段（2026-12-26 凌晨）

- 新增 **魔法小魔女**（深紫尖顶帽、星星斗篷、小月亮胸针、紫黑百褶裙）和 **向日葵田园装**（草帽、奶油色田园裙、向日葵小围裙、小斜挎包）。
- 给 **雪夜红装 / 星夜礼服** 补齐之前缺的 6 个动作（挠痒咯咯笑、傲娇生气、思考冒泡、原地踱步张望、清点归档、垂头叹气冒汗）；给两套新装一次做满 **12 段**（待机呼吸 + 5 个点击回应 + 6 个工作状态）。
- 一共 36 段（旧两套×6 + 新两套×12），仍用 `seedance-2-mini` 480p/4s，36,683.1 积分（墨轩充值批准）。四套 AI 动画现在都是 **12 段完整动作**。
- 菜单 9 项（8 套 + 原版主宠）；八套总览：`docs/previews/八套上身预览.png`；验证：`docs/验证记录-0.4.0.md`。

## v0.3.1 新增：两套新衣服（2026-12-25 晚，历史）

- 新增 **雪夜红装**（酒红贝雷帽、毛绒短斗篷、红黑格纹裙、酒红短靴）和 **星夜礼服**（深蓝星空礼服、金色小皇冠、星点裙摆）。
- 用 Beatra 视频换装 `seedance-2-mini`（480p / 4 秒 / 16:9）生成：每套 6 个核心动作（待机呼吸、开心跃动、元气挥手、害羞惊讶、忙碌点按、雀跃庆祝），共 12 段、花 12,240 分（墨轩批准）；其余 6 个少见互动暂时复用同套相近动作，不是单独生成的。
- 绿幕抠像 → 正倒放 8 秒循环 → VP9 alpha webm；实机验证：两套都能出现在菜单里、正常显示和点击互动。
- 预览见 `docs/previews/新装-雪夜红装.png`、`docs/previews/新装-星夜礼服.png`，验证见 `docs/验证记录-0.3.1-新装.md`。

## v0.3.0 改了什么

- **一键安装/卸载**：`一键安装.cmd` / `一键卸载.cmd` 自动装包、备份、写 bundles；不再需要复制 tgz 后手改 JSON。
- **升级不再冲掉你的东西**：`installed.json` 记版本与每个素材的 sha256；缺的补、你改过的配置保留（名字 / display / position / 额外宠物）；旧素材被改过时先备份到插件的 `backup/` 再换。
- **换装更稳**：同一时间只显示一套；切换时先把菜单改成「切换中…」并排队。
- **失败有退路、也有提示**：写配置后重读校验；任一步失败自动回滚到切换前；菜单出现「⚠ 上次切换失败，点此重试」，结果写进 `~/.dsh/huasheng-wardrobe/last-result.json`。
- **当前项带 ✔**：菜单里当前穿的那套显示「✔当前」，一眼知道现在是哪套。
- **dsh-pet 地址可配**：`HUASHENG_WARDROBE_PET_API` 显式指定，或 `HUASHENG_WARDROBE_PET_PORT` / `..._API_PREFIX`；默认 `/dsh-pet-7340`、找不到再试 `/dsh-pet`。
- **自动测试**：`node --test tests/`，12 项（升级合并、旧版升级备份、完整性、菜单、回滚、地址发现等）全部通过。
- **四套预览 / 对比 / 演示 GIF**：全部来自随包的真实 webm 抽帧，见 `docs/previews/`。

详细评审对照（哪些改了、哪些还没做、哪些话不能这么说）：[docs/评审对照-0.3.0.md](docs/评审对照-0.3.0.md)。旧版开发记录收在 [docs/开发记录-0.2.0.md](docs/开发记录-0.2.0.md)。

- **真机实测**：2026-12-25 在本机真实 DSH + dsh-pet 0.4.14 上把 汉服 / 小鲸鱼睡衣 / 蓝卫衣运动装 / 原版主宠 / 学院装 逐套切过一遍，并验证了重启后插件自动恢复；详见 `docs/验证记录-0.3.0.md`。

## 已知限制（先说实话）

- **不是「零风险」**：换装走 dsh-pet 的本地 HTTP 接口，不写 dsh-pet 源码；但 dsh-pet 的接口/鉴权/端口以后变了，插件也可能要跟着改。
- **没在所有环境测过**：目前只在本机 Windows + DSH desktop + dsh-pet 0.4.14 上跑过；macOS/Linux、多 profile、新版本 dsh-pet 都未实测。
- **第一次装可能要开两次 DSH**（先铺素材、再扫菜单）；这不是安装失败。
- **安装一键脚本只写了 Windows PowerShell 版**；macOS/Linux 用户按 `docs/安装说明.md` 手动安装。
- **未上架 npm / 未定价 / 未做付费转化验证**；`SALE.md` 只是待验证的上架草稿，不是「已经能卖」的结论。
- **素材授权只够当免费示例**：自带八套是二创（大肥鱼/溟月），按 CC BY-NC-SA 4.0 **非商业**；代码 MIT。要卖衣服包必须做 100% 原创角色或拿到商用授权，详见 `LICENSE-ASSETS`、`PACK.md`、`SALE.md`。
- 只支持 single 模式：同一时间只显示一套，没有「网页和桌面各穿一套」的开关。

排障先看 `~/.dsh/huasheng-wardrobe/plugin.log`（启动、鉴权、菜单注册）和 `last-result.json`（最近一次换装结果）。

## 它怎么工作

- 不修改 dsh-pet 一行代码，只调用它的本地接口：`/menu/item`、`/menu/events`、`/pet-display`。
- 启动时把 `pets/hs-*-config.json` + 12 段 `*.webm` 按 dsh-pet 的 pet pack 约定装进 `$DSH_HOME/dsh-pet/pet/`（默认 `~/.dsh/dsh-pet/pet/`）。
- 访问 dsh-pet 的本地接口需要 DSH 的登录 Cookie：插件用 DSH 给的带 token 入口 URL 换 Cookie 后再请求，不把 token 写进磁盘。
- 同一时间只显示一套；切「原版主宠」时恢复 dsh-pet 原来的显示设置。
- 没有 dsh-pet 时：只打日志，不写它的目录，不注册菜单。

## 许可与署名

| 部分 | 许可 |
|---|---|
| 代码（`index.js`、`installer/`、`cordis.patch.yml`） | MIT，见 `LICENSE` |
| 八套衣服素材（`pets/` 下的 webm 与形象） | CC BY-NC-SA 4.0（署名 · 非商业 · 相同方式共享），见 `LICENSE-ASSETS`、`NOTICE` |

- 素材是二创：基于 [dsh-pet](https://github.com/PC2005-cloud/dsh-pet)（© 2026 PC2005-cloud，MIT）的形象；原型「溟月」出自 B 站 [@上善无形](https://space.bilibili.com/4456176)，DeepSeek 版（女仆鲸鱼娘）设计出自 B 站 [@ZipZipPipe](https://space.bilibili.com/4168597)。大肥鱼形象按 CC BY-NC-SA 4.0 **不可商用**。
- 四套衣服立绘由 Beatra `qwen-image-3.0` 图生图、再用换装重绘流程制作的 12 段循环动画（2026-12-17/18）。
- 思路参考了 [pet-dress](https://github.com/Yuhuan-zz/pet-dress)（MIT）；代码独立重写。
- 非官方项目，不代表 DeepSeek / dsh-pet / 上述原作者。

## 开发与测试

```bash
node --check index.js
node --test tests/
```

预览图重新生成：`python tools/make_previews.py`（Windows，需 Pillow + ffmpeg 的 libvpx-vp9）。
打包：`npm pack` → `huasheng-wardrobe-0.4.0.tgz`；一键安装包把 tgz 与 `installer/` 放一起再压缩。

## 致谢

[dsh-pet](https://github.com/PC2005-cloud/dsh-pet) · [pet-dress](https://github.com/Yuhuan-zz/pet-dress) · [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)
