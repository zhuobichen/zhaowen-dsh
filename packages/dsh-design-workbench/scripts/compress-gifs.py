import os
from PIL import Image

SRC = 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-dsh/packages/dsh-design-workbench/covers/glass-gif'
OUT = SRC  # 原地覆盖

TARGETS = ['barredewe.gif', 'rdev-project.gif', 'iart-showcase.gif']
MAX_W = 720
MAX_FRAMES = 24

for name in TARGETS:
    p = os.path.join(SRC, name)
    if not os.path.exists(p):
        print('缺文件', name)
        continue
    before = os.path.getsize(p)
    im = Image.open(p)
    total = getattr(im, 'n_frames', 1)
    dur = im.info.get('duration', 80) or 80
    step = max(1, total // MAX_FRAMES)
    frames = []
    for i in range(0, total, step):
        im.seek(i)
        f = im.convert('RGB')
        w, h = f.size
        if w > MAX_W:
            f = f.resize((MAX_W, int(h * MAX_W / w)), Image.LANCZOS)
        frames.append(f.convert('P', palette=Image.ADAPTIVE, colors=128))
    frames[0].save(p, save_all=True, append_images=frames[1:],
                   duration=max(40, dur * step), loop=0, optimize=True, disposal=2)
    after = os.path.getsize(p)
    print('%-18s %6.1fMB → %5.2fMB  (%d/%d 帧, %dx%d)'
          % (name, before / 1048576, after / 1048576, len(frames), total,
             frames[0].width, frames[0].height))
