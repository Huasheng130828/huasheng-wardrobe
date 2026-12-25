# 更新日志

## 0.4.0 · 2026-12-26

- 新增两套 AI 动画换装：「魔法小魔女」（`hs-witch`）和「向日葵田园装」（`hs-sunflower`），各 12 段完整动作。
- 给「雪夜红装」「星夜礼服」补齐缺的 6 段（挠痒咯咯笑 / 傲娇生气 / 思考冒泡 / 原地踱步张望 / 清点归档 / 垂头叹气冒汗）→ 四套 AI 动画全部 **12 段完整动作**。
- 本轮 36 段（旧两套 6×2 + 新两套 12×2）用 `seedance-2-mini` 480p/4s 补齐，36,683.1 积分；1,020 分/段；38 段申请、36 段成功（0 失败；2 段重复申请未重复收费）。
- 四套各 12 段绿幕抠像 → 正倒放 8.0s → VP9 alpha webm（864×496）；八套配置统一标准事件映射；菜单变 9 项。
- 新增 `docs/previews/八套上身预览.png`；`docs/验证记录-0.4.0.md` 记本轮真机验证。
- 已知限制未变：AI 动作 8 段循环、个别角度细节不完全一致；素材仍 CC BY-NC-SA 4.0 非商业；未上 npm / 未定价。

## 0.3.1 · 2026-12-25

- 新增两套 AI 动画换装：「雪夜红装」「星夜礼服」（`hs-snowred` / `hs-starnight`）。
- 用 Beatra `seedance-2-mini`（480p/4s/16:9）生成 12 段（每套 6 个核心动作：待机呼吸/开心跃动/元气挥手/害羞惊讶/忙碌点按/雀跃庆祝），共 12,240 分；其余 6 个少见互动复用同套相近动作（配置只引用实际存在的 6 个动画名）。
- 绿幕抠像 + 正倒放 8s 循环 + VP9 alpha webm（864×496）；两套已装进 `~/.dsh/dsh-pet/pet/` 并实机显示/点击通过；菜单变 7 项。
- 预览：`docs/previews/新装-雪夜红装.png`、`docs/previews/新装-星夜礼服.png`；验证：`docs/验证记录-0.3.1-新装.md`。

## 0.3.0 · 2026-12-25

- 新增 Windows 一键安装/卸载脚本（`installer/`）：自动找 profile、检查 dsh-pet、备份、`pnpm add file:./tgz`、自动写 `dsh.profile.bundles`、校验版本与素材。
- `installPacks()` 升级：`installed.json` 记版本和每个素材 sha256；只补缺的、不覆盖用户改的服装名/显示状态/位置；用户改过的旧素材先备份再覆盖。
- `switchWithRollback()`：写配置后重读校验；任一步失败全部回滚。菜单切换中加锁并排队；失败后出现重试项；当前项带 `✔当前`。
- `HUASHENG_WARDROBE_PET_API` / `..._PET_PORT` / `..._API_PREFIX` 可配置 dsh-pet 接口地址，默认仍 7340。
- 新增 `tests/wardrobe.test.mjs`（12 项，`node --test tests/`）；含从 v0.2.0 旧 `installed.json` 升级时先备份改过的素材。
- 新增 `docs/previews/` 四套预览图、原版对比图、演示 GIF；`tools/make_previews.py` 可复现（需要 libvpx-vp9 解码 alpha）。
- 新增 `plugin.log` 常驻诊断日志（`~/.dsh/huasheng-wardrobe/plugin.log`）。
- 修复冷启动竞态：`webserver/entry-url` 在 inject 时未就绪会让鉴权一直 401、菜单不出现；现在每 2 秒重试获取带 token 的入口 URL，22:20 冷启动实测通过。
- 2026-12-25 22:14–22:17 真机逐套切换 汉服 / 小鲸鱼睡衣 / 蓝卫衣运动装 / 原版主宠 / 学院装 全部成功。
- README / 安装说明 / 评审对照重写；旧版长开发记录挪到 `docs/开发记录-0.2.0.md`。

## 0.2.0 · 2026-12-18

- 自动发现 `pets/*-config.json`，不再写死四套。
- AI 换装重绘的 12 段原版动画（待机、5 个点击回应、6 个工作状态）。
- 清掉调试硬编码；新增 `SALE.md`、`PACK.md`；打 tgz。

更早的 0.1.x 开发记录见 `docs/开发记录-0.2.0.md`。
