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

def logo(bg, scale=SCALE, dy=8):
    im = Image.new('RGBA', (SIZE, SIZE), bg)
    w = round(SIZE * scale)
    c = cloud.resize((w, round(cloud.height * w / cloud.width)), Image.LANCZOS)
    im.alpha_composite(c, ((SIZE - c.width) // 2, (SIZE - c.height) // 2 + dy))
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

# ---- 스킨에 넣는 그림 ----
from PIL import ImageFont
SKIN = HERE.parent / 'skin' / 'images'
# 작업물 카드·글 끝 표시용 작은 구름(투명, 2배 해상도)
mark = cloud.resize((64, round(cloud.height * 64 / cloud.width)), Image.LANCZOS)
mark.save(SKIN / 'cloud.png', optimize=True)
shutil.copyfile(PUB / 'apple-touch-icon.png', SKIN / 'apple-touch-icon.png')

# ---- 홈 og:image (= 티스토리 블로그 이미지) ----
# 구름·이름·소개를 한 묶음으로 보고 위아래 여백이 같게 가운데에 둔다. 묶음 폭은 가운데 630 정사각형 안.
# 티스토리는 이 그림을 가로 800px(R800x0)로 줄여 내보내므로 글자를 크고 진하게 둔다.
# 글자가 뭉개지지 않게 2배(2400x1260)로 그린 뒤 LANCZOS 로 줄인다.
K = 2
W, H = 1200 * K, 630 * K
og = Image.new('RGBA', (W, H), BG['light'])
cw = 250 * K
c = cloud.resize((cw, round(cloud.height * cw / cloud.width)), Image.LANCZOS)
FONT = '/System/Library/Fonts/AppleSDGothicNeo.ttc'
bold = ImageFont.truetype(FONT, 64 * K, index=6)   # Bold
sub = ImageFont.truetype(FONT, 44 * K, index=6)    # Bold
NAME, TAG = 'dev_leneu', '만들고 운영하며 배운 것들'
d = ImageDraw.Draw(og)
GAP1, GAP2 = 30 * K, 18 * K
b1 = d.textbbox((0, 0), NAME, font=bold, anchor='lt')
b2 = d.textbbox((0, 0), TAG, font=sub, anchor='lt')
assert max(b1[2], b2[2], cw) <= 630 * K, '묶음이 가운데 630 정사각형을 넘는다'
top = (H - (c.height + GAP1 + b1[3] + GAP2 + b2[3])) // 2
og.alpha_composite(c, ((W - c.width) // 2, top))
y = top + c.height + GAP1
d.text((W // 2, y), NAME, font=bold, fill='#14171f', anchor='mt')
d.text((W // 2, y + b1[3] + GAP2), TAG, font=sub, fill='#2a2f3a', anchor='mt')
og.convert('RGB').resize((1200, 630), Image.LANCZOS).save(HERE / 'og-1200x630.png', optimize=True)

# ---- 글 끝 블로그 소개 상자(티스토리 Namecard)의 로고 ----
for k in ('light', 'dark'):
    # 36px 원 안에서 구름 외곽 상자가 정가운데에 오게(dy=0) 잘 보이게 구름을 더 크게(폭 78%, 반대각선 약 0.48 < 0.5)
    logo(BG[k], 0.78, dy=0).resize((128, 128), Image.LANCZOS).save(SKIN / f'logo-{k}.png', optimize=True)
