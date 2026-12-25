# -*- coding: utf-8 -*-
"""Generate the four hs-*-config.json with rich action pools (run after make_outfit_actions.py)."""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
PETS = os.path.join(HERE, '..', 'pets')

COMMON_CATS = [
    {"id": "花生小动作", "weight": 22, "actions": ["悠闲哼歌", "东张西望", "写代码", "打瞌睡", "吃东西", "轻快摇摆舞", "漂浮踏步", "开心蹦跳", "害羞捂脸"]},
]
EXTRA = {
    'academy': ('hs-academy', '花生·学院装', '白衬衫 + 深蓝领结 + 百褶裙 + 中筒袜', [], {"start": ["打瞌睡"], "loop": ["打瞌睡"], "end": ["打瞌睡"]}),
    'hanfu': ('hs-hanfu', '花生·汉服', '淡青国风汉服 + 小鲸鱼香囊', [], {"start": ["打瞌睡"], "loop": ["打瞌睡"], "end": ["打瞌睡"]}),
    'pajama': ('hs-pajama', '花生·小鲸鱼睡衣', '奶白毛绒连体睡衣 + 小鲸鱼兜帽，带打盹与睡觉', [
        {"id": "睡衣日常", "weight": 16, "actions": ["原地小憩沉眠", "哈欠连天", "打瞌睡被惊醒", "悠闲哼歌"]},
    ], {"start": ["睡觉-开始"], "loop": ["睡觉-循环"], "end": ["睡觉-起来"]}),
    'sport': ('hs-sport', '花生·蓝卫衣运动装', '浅蓝连帽卫衣 + 白短裤 + 鲸鱼发带，会出拳/抱拳/跳舞', [
        {"id": "拳馆时间", "weight": 18, "actions": ["出拳", "抱拳", "蹦跳", "跳舞", "道谢"]},
    ], {"start": ["打瞌睡"], "loop": ["打瞌睡"], "end": ["打瞌睡"]}),
}

for outfit, (kind, name, desc, extra_cats, sleep) in EXTRA.items():
    cfg = {
        "pets": [{
            "id": kind, "name": name, "size": 420,
            "balanceEnabled": True, "whisperEnabled": True, "workStatusEnabled": True, "fixedEnabled": False,
            "display": "none", "position": {"corner": "top-right", "marginX": 24, "marginY": 100},
        }],
        "_comment": [f"花生衣柜 · {name}：{desc}。", "素材为基于 dsh-pet（PC2005-cloud/dsh-pet）形象的二创，CC BY-NC-SA 4.0，非商业使用，公开渠道请署名原作者。"],
        "animations": {
            "idle": ["轻快摇摆舞", "悠闲哼歌", "待机呼吸"],
            "turn": ["东张西望"],
            "drag": ["被拖拽悬空"],
            "clicks": ["开心蹦跳", "害羞捂脸", "傲娇生气", "挠痒咯咯笑", "挥手"],
            "moves": {
                "default": {"minDist": 60, "maxDist": 240, "margin": 20, "leadSec": 2, "tailSec": 2},
                "actions": [{"name": "螃蟹走路"}, {"name": "漂浮踏步"}, {"name": "奔跑"}],
            },
            "categories": extra_cats + COMMON_CATS,
            "events": {
                "workStatus": [["东张西望"], ["轻快摇摆舞"], ["悠闲哼歌"], ["东张西望"], ["开心蹦跳"], ["眩晕扶额"]],
                "balance": [["开心蹦跳"], ["开心蹦跳"], ["待机呼吸"], ["东张西望"], ["害羞捂脸"], ["打瞌睡"]],
            },
            "sleep": [sleep],
        },
    }
    with open(os.path.join(PETS, f"{kind}-config.json"), "w", encoding="utf-8") as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("wrote", kind)
