"""
生成 PWA 图标。

用法（需 Pillow）：
    python scripts/generate-icons.py

输出到 public/icons/：
    icon-192.png            普通图标
    icon-512.png            普通图标
    icon-maskable-512.png   Android 自适应图标（图形收在安全区内）
    apple-touch-icon.png    iOS 主屏图标

图形是纯几何绘制的（棕底 + 白色书本），不依赖任何字体，
所以在任何机器上生成的结果都一致。
"""
from pathlib import Path

from PIL import Image, ImageDraw

ACCENT = (138, 90, 43)
WHITE = (255, 255, 255)

OUT_DIR = Path(__file__).resolve().parent.parent / 'public' / 'icons'


def draw_book(size: int, glyph_ratio: float) -> Image.Image:
    """画一个 size×size 的图标，书本图形占据 glyph_ratio 的边长。"""
    image = Image.new('RGB', (size, size), ACCENT)
    draw = ImageDraw.Draw(image)

    box = size * glyph_ratio
    left = (size - box) / 2
    top = (size - box) / 2
    right = left + box
    bottom = top + box

    gap = box * 0.06
    radius = box * 0.05
    page_width = (box - gap) / 2

    # 两页书本
    draw.rounded_rectangle(
        [left, top, left + page_width, bottom], radius=radius, fill=WHITE
    )
    draw.rounded_rectangle(
        [right - page_width, top, right, bottom], radius=radius, fill=WHITE
    )

    # 书页上的「文字」：几道短线，让图形读起来是书页而不是两块砖
    line_height = max(1, int(box * 0.028))
    line_radius = line_height / 2
    line_gap = box * 0.085
    inset = page_width * 0.18
    first_line_y = top + box * 0.22
    for page_left in (left, right - page_width):
        for index in range(4):
            y = first_line_y + index * line_gap
            if y + line_height > bottom - box * 0.12:
                break
            # 最后一行短一点，像段落收尾
            width = page_width - inset * 2
            if index == 3:
                width *= 0.6
            draw.rounded_rectangle(
                [page_left + inset, y, page_left + inset + width, y + line_height],
                radius=line_radius,
                fill=ACCENT,
            )

    # 书脊：中间一道细缝，让两页分得更清楚
    spine_width = max(1, int(box * 0.012))
    draw.rectangle(
        [size / 2 - spine_width / 2, top, size / 2 + spine_width / 2, bottom],
        fill=ACCENT,
    )

    return image


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # 普通图标：图形占 68%
    for size in (192, 512):
        draw_book(size, 0.68).save(OUT_DIR / f'icon-{size}.png', optimize=True)

    # maskable：Android 会裁成圆形，图形必须收在中间 60% 内
    draw_book(512, 0.58).save(OUT_DIR / 'icon-maskable-512.png', optimize=True)

    # iOS 主屏图标（系统自己加圆角，所以用满幅图形）
    draw_book(180, 0.70).save(OUT_DIR / 'apple-touch-icon.png', optimize=True)

    for path in sorted(OUT_DIR.glob('*.png')):
        with Image.open(path) as img:
            print(f'{path.name}: {img.size[0]}x{img.size[1]}')


if __name__ == '__main__':
    main()
