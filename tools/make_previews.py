"""从随插件发布的真实 webm 动画抽帧，生成四套上身预览图。

用法（需要 Pillow）：
    python tools/make_previews.py
输出：docs/previews/四套上身预览.png、docs/previews/原版vs学院装.png
"""
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "previews"
FRAMES = OUT / "_frames"
FFMPEG = Path(r"C:\Users\Admin\AppData\Local\Programs\ffmpeg\ffmpeg-9.1-essentials_build\bin\ffmpeg.exe")

OUTFITS = [
    ("hs-academy", "学院装", "白衬衫 · 深蓝领结 · 百褶裙"),
    ("hs-hanfu", "汉服", "淡青国风 · 小鲸鱼香囊"),
    ("hs-pajama", "小鲸鱼睡衣", "奶白毛绒连体 · 小鲸鱼兜帽"),
    ("hs-sport", "蓝卫衣运动装", "浅蓝连帽卫衣 · 鲸鱼发带"),
]


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    for name in (["msyhbd.ttc", "msyh.ttc"] if bold else ["msyh.ttc", "msyhbd.ttc"]):
        p = Path(r"C:\Windows\Fonts") / name
        if p.exists():
            return ImageFont.truetype(str(p), size)
    return ImageFont.load_default()


def extract(src: Path, dst: Path, t: float) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        # 这些 webm 用 VP9 的 alpha side data（ALPHA_MODE=1）；必须指定 libvpx-vp9 解码器，
        # 否则 ffmpeg 默认解码器会丢掉透明通道，抽出来是一块灰底。
        [str(FFMPEG), "-y", "-v", "error", "-c:v", "libvpx-vp9", "-ss", str(t), "-i", str(src), "-frames:v", "1", "-pix_fmt", "rgba", str(dst)],
        check=True,
    )


def cropped_frame(src: Path) -> Image.Image:
    """抽帧并按 alpha 裁到角色，返回 RGBA；抽帧只用于预览，不修改发布素材。"""
    tmp = FRAMES / f"_tmp-{src.stem}.png"
    extract(src, tmp, 0.4)
    img = Image.open(tmp).convert("RGBA")
    bbox = img.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
    if bbox:
        pad = 12
        bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(img.width, bbox[2] + pad), min(img.height, bbox[3] + pad))
        img = img.crop(bbox)
    return img


def vgrad(w: int, h: int, top=(9, 24, 46), bottom=(17, 51, 82)) -> Image.Image:
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        c = tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = c
    return img.convert("RGBA")


def rounded_mask(w: int, h: int, r: int) -> Image.Image:
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), radius=r, fill=255)
    return m


def paste_card(canvas: Image.Image, box, label: str, sub: str, frame: Image.Image, art_h: int) -> None:
    x, y, w, h = box
    card = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    card.paste((255, 255, 255, 16), (0, 0, w, h), rounded_mask(w, h, 28))
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.rounded_rectangle((1, 1, w - 2, h - 2), radius=28, outline=(123, 198, 255, 64), width=2)
    canvas.alpha_composite(card, (x, y))
    canvas.alpha_composite(layer, (x, y))
    d2 = ImageDraw.Draw(canvas)
    d2.text((x + 26, y + 22), label, font=font(34, True), fill=(240, 248, 255))
    d2.text((x + 26, y + 68), sub, font=font(20), fill=(156, 200, 232))
    scale = min((w - 56) / frame.width, art_h / frame.height)
    fw, fh = max(1, round(frame.width * scale)), max(1, round(frame.height * scale))
    art = frame.resize((fw, fh), Image.LANCZOS)
    ax = x + (w - fw) // 2
    ay = y + 108 + (art_h - fh) // 2
    canvas.alpha_composite(art, (ax, ay))


def main() -> None:
    FRAMES.mkdir(parents=True, exist_ok=True)
    frames = {}
    for kind, _, _ in OUTFITS:
        frames[kind] = cropped_frame(ROOT / "pets" / f"{kind}-animation" / "待机呼吸.webm")

    # ---- 四套上身预览（2 x 2） ----
    W, H = 1600, 1500
    cv = vgrad(W, H)
    d = ImageDraw.Draw(cv)
    d.text((70, 44), "花生衣柜 0.3.0 · 四套上身预览", font=font(52, True), fill=(245, 250, 255))
    d.text((72, 114), "从随插件发布的 webm 动画里抽的真实帧（待机呼吸）· 在 DSH 桌宠上的实际效果以桌面为准", font=font(22), fill=(160, 202, 234))
    for i, (kind, label, sub) in enumerate(OUTFITS):
        col, row = i % 2, i // 2
        box = (70 + col * 744, 170 + row * 630, 700, 600)
        paste_card(cv, box, f"{label}", sub, frames[kind], 420)
    d.text((72, 1438), "每个衣服包 12 段动画（待机 / 5 个点击回应 / 6 个工作状态）· 只换衣服和动画，不改桌宠名字", font=font(22), fill=(146, 190, 224))
    OUT.mkdir(parents=True, exist_ok=True)
    p1 = OUT / "四套上身预览.png"
    cv.convert("RGB").save(p1, quality=95)

    # ---- 原版 vs 学院装 ----
    original_src = Path(r"C:\Users\Admin\.dsh\profiles\desktop\node_modules\dsh-pet\assets\webm\待机呼吸休闲.webm")
    if original_src.exists():
        orig = cropped_frame(original_src)
        W2, H2 = 1100, 780
        c2 = vgrad(W2, H2)
        d2 = ImageDraw.Draw(c2)
        d2.text((60, 42), "换装前后 · 原版主宠 vs 学院装", font=font(44, True), fill=(245, 250, 255))
        d2.text((62, 102), "左：dsh-pet 自带的原版主宠待机；右：花生衣柜「学院装」· 同一段待机呼吸动作换装重绘", font=font(21), fill=(160, 202, 234))
        paste_card(c2, (60, 162, 470, 540), "原版主宠", "dsh-pet 自带 · 待机呼吸休闲", orig, 360)
        paste_card(c2, (570, 162, 470, 540), "学院装（花生衣柜）", "AI 换装重绘 · 待机呼吸", frames["hs-academy"], 360)
        d2.text((62, 726), "注：两套动画的分辨率/取景来自各自源片，仅作换装对比；实际桌面显示大小由 dsh-pet 的 size 决定。", font=font(20), fill=(146, 190, 224))
        c2.convert("RGB").save(OUT / "原版vs学院装.png", quality=95)

    # 清理临时抽帧（只保留最终预览图）
    for p in FRAMES.glob("*.png"):
        p.unlink()
    try:
        FRAMES.rmdir()
    except OSError:
        pass
    print("saved:", p1)


if __name__ == "__main__":
    main()
