#!/usr/bin/env python3
"""生成课表网站图标：icon-180 / icon-192 / icon-512 / favicon"""
import os
from PIL import Image, ImageDraw

BASE = 512
OUT_DIR = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


def draw_icon(size):
    f = size / BASE
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # 蓝色背景（全出血方形，iOS 会自动裁圆角）
    d.rectangle([0, 0, size, size], fill=(79, 110, 247, 255))

    # 顶部装订环
    ring = (57, 88, 235, 255)
    d.rounded_rectangle([150 * f, 116 * f, 188 * f, 178 * f], radius=14 * f, fill=ring)
    d.rounded_rectangle([324 * f, 116 * f, 362 * f, 178 * f], radius=14 * f, fill=ring)

    # 日历主体（白色卡片）
    d.rounded_rectangle([92 * f, 150 * f, 420 * f, 448 * f], radius=34 * f, fill=(255, 255, 255, 255))
    # 头部色带
    d.rounded_rectangle([92 * f, 150 * f, 420 * f, 252 * f], radius=34 * f, fill=(61, 92, 240, 255))
    d.rectangle([92 * f, 216 * f, 420 * f, 252 * f], fill=(61, 92, 240, 255))

    # 网格线（2 横 2 竖）
    line = (219, 227, 240, 255)
    lw = max(1, int(6 * f))
    for y in (316, 380):
        d.rectangle([108 * f, y * f, 404 * f, (y + lw) * f], fill=line)
    for x in (200, 302):
        d.rectangle([x * f, 268 * f, (x + lw) * f, 432 * f], fill=line)

    # 高亮课程格
    d.rounded_rectangle([312 * f, 324 * f, 396 * f, 372 * f], radius=10 * f, fill=(199, 212, 255, 255))

    return img


if __name__ == "__main__":
    for name, size in [("icon-180.png", 180), ("icon-192.png", 192), ("icon-512.png", 512), ("favicon.png", 64)]:
        img = draw_icon(size)
        path = os.path.join(OUT_DIR, name)
        img.save(path)
        print("saved:", path, img.size)
