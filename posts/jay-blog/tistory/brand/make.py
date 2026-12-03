# 구름 로고 시안을 만든다. 원본은 web/public/icon-master-transparent.png (SVG 원본은 저장소에 없다).
#   python3 posts/jay-blog/tistory/brand/make.py
from pathlib import Path
from PIL import Image, ImageDraw
import shutil

HERE = Path(__file__).resolve().parent
PUB = HERE.parents[3] / 'web' / 'public'
src = Image.open(PUB / 'icon-master-transparent.png').convert('RGBA')
cloud = src.crop(src.getchannel('A').getbbox())

# 배경 = 스킨 토큰 (light --bg-0, dark --bg-1, accent light --accent)
BG = {'light': '#f4f5f8', 'dark': '#13141b', 'accent': '#5b3df5'}
SIZE, SCALE = 512, 0.66  # 구름 폭 = 66%. 원형으로 잘려도 모서리가 안 닿는다(반대각선 약 0.4 < 0.5)

def logo(bg):
    im = Image.new('RGBA', (SIZE, SIZE), bg)
    w = round(SIZE * SCALE)
    c = cloud.resize((w, round(cloud.height * w / cloud.width)), Image.LANCZOS)
    im.alpha_composite(c, ((SIZE - c.width) // 2, (SIZE - c.height) // 2 + 8))
    return im.convert('RGB')

logos = {k: logo(v) for k, v in BG.items()}
for k, im in logos.items():
    im.save(HERE / f'logo-{k}-512.png', optimize=True)

# 원형 크롭 확인용: 512 원형과 프로필 크기(48) 원형을 나란히
sheet = Image.new('RGB', (3 * 560, 640), '#ffffff')
mask = Image.new('L', (SIZE, SIZE), 0)
ImageDraw.Draw(mask).ellipse((0, 0, SIZE - 1, SIZE - 1), fill=255)
for i, (k, im) in enumerate(logos.items()):
    sheet.paste(im, (i * 560 + 24, 24), mask)
    small = im.resize((48, 48), Image.LANCZOS)
    sm = mask.resize((48, 48), Image.LANCZOS)
    sheet.paste(small, (i * 560 + 256, 568), sm)
sheet.save(HERE / 'circle-check.png', optimize=True)

# 파비콘은 사이트에 이미 있는 같은 구름 파일을 그대로 쓴다
for name in ('favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png'):
    shutil.copyfile(PUB / name, HERE / name)
print('ok', sorted(p.name for p in HERE.iterdir()))
