/**
 * 生成「代码生动画」12 种风格的定格样张。
 * 每种风格都是纯 CSS/SVG/Canvas 实现（这本身就是它的定义）；
 * 截图时把动画定格在代表帧，作为工作台封面。
 *
 * 用法：node gen-codeanim.mjs
 */
import { writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const OUT = 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/codeanim'
const TMP = 'D:/github_project/ZhaoWen_GitHub维护/_design/.ca-tmp'
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true })
if (existsSync(TMP)) rmSync(TMP, { recursive: true, force: true })
mkdirSync(TMP, { recursive: true })

const W = 800, H = 500

/** 每种风格：返回 { css, body }。动画用 animation-delay 定格到代表帧。 */
const STYLES = {
  'particle-field': {
    name: '粒子场',
    css: `body{margin:0;background:radial-gradient(ellipse at 50% 45%,#101a2e 0%,#05070d 70%);overflow:hidden}
canvas{display:block}`,
    body: `<canvas id="c" width="${W}" height="${H}"></canvas>
<script>
const cv=document.getElementById('c'),x=cv.getContext('2d'),W=${W},H=${H};
const P=[];for(let i=0;i<260;i++){P.push({a:Math.random()*Math.PI*2,r:30+Math.random()*190,s:.2+Math.random()*.8,
  z:.3+Math.random()*.7,t:Math.random()*6.28})}
let f=0;
function draw(){f++;x.clearRect(0,0,W,H);
  for(const p of P){const a=p.a+f*0.004*p.s,r=p.r+Math.sin(f*0.02+p.t)*14;
    const px=W/2+Math.cos(a)*r,py=H/2+Math.sin(a)*r*0.62;
    const g=x.createRadialGradient(px,py,0,px,py,2.6*p.z+1);
    g.addColorStop(0,'rgba(140,200,255,.95)');g.addColorStop(1,'rgba(90,150,255,0)');
    x.fillStyle=g;x.beginPath();x.arc(px,py,2.4*p.z+.6,0,7);x.fill()}
  // 中心核心
  const c=x.createRadialGradient(W/2,H/2,0,W/2,H/2,70);
  c.addColorStop(0,'rgba(120,180,255,.35)');c.addColorStop(1,'rgba(20,40,80,0)');
  x.fillStyle=c;x.beginPath();x.arc(W/2,H/2,70,0,7);x.fill();
  requestAnimationFrame(draw)}
draw()
</script>`,
  },

  'gradient-flow': {
    name: '流体渐变',
    css: `body{margin:0;overflow:hidden;background:#0b1020}
.w{position:absolute;inset:-30%;filter:blur(70px);opacity:.95;
  background:conic-gradient(from var(--a,0deg) at 45% 50%,#ff5f6d,#ffc371,#42e695,#3bb2f6,#a06bff,#ff5f6d);
  animation:spin 14s linear infinite}
@keyframes spin{to{transform:rotate(1turn) scale(1.08)}}
.g{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,transparent 30%,rgba(6,8,18,.85) 78%)}
.t{position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-family:system-ui;
  font-size:56px;font-weight:800;letter-spacing:-1px;text-shadow:0 2px 30px rgba(0,0,0,.5)}`,
    body: `<div class="w"></div><div class="g"></div><div class="t">FLOW</div>`,
  },

  'line-draw': {
    name: '描线生长',
    css: `body{margin:0;background:#faf8f3;display:grid;place-items:center;overflow:hidden}
svg{width:88%}
.p{fill:none;stroke:#1f2a44;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;
  stroke-dasharray:var(--L);stroke-dashoffset:var(--L);animation:grow 3.2s cubic-bezier(.6,.05,.25,1) forwards;
  animation-play-state:paused;animation-delay:var(--d,0s)}
@keyframes grow{to{stroke-dashoffset:0}}
.accent{stroke:#c2452d;stroke-width:3}
.dot{fill:#1f2a44}
.lbl{font-family:system-ui;font-size:13px;fill:#5b6478}`,
    body: `<svg viewBox="0 0 620 360">
  <path class="p accent" pathLength="100" style="--L:100;--d:-2.0s" d="M60 300 H560"/>
  <path class="p" pathLength="100" style="--L:100;--d:-2.4s" d="M110 300 V150 H300 V300"/>
  <path class="p" pathLength="100" style="--L:100;--d:-2.7s" d="M340 300 V110 H520 V300"/>
  <path class="p" pathLength="100" style="--L:100;--d:-2.9s" d="M300 150 C340 120 380 120 420 150"/>
  <circle class="dot" cx="110" cy="300" r="4.5"/><circle class="dot" cx="300" cy="150" r="4.5"/>
  <circle class="dot" cx="520" cy="110" r="4.5"/><circle class="dot" cx="420" cy="150" r="4.5"/>
  <text class="lbl" x="80" y="330">入口</text><text class="lbl" x="270" y="330">汇聚</text>
  <text class="lbl" x="495" y="330">出口</text>
</svg>`,
  },

  'glitch-slice': {
    name: '故障切片',
    css: `body{margin:0;background:#07070b;display:grid;place-items:center;overflow:hidden}
.stage{position:relative;display:inline-block;font-family:ui-monospace,Consolas,monospace;font-size:96px;font-weight:800;letter-spacing:6px}
.l{display:block;position:relative;color:#f2f2f2}
.r{position:absolute;top:0;left:0;color:#ff2d55;mix-blend-mode:screen;animation:sk 1.6s steps(1) infinite;animation-play-state:paused;animation-delay:-.7s}
.b{position:absolute;top:0;left:0;color:#00e5ff;mix-blend-mode:screen;animation:sk2 1.6s steps(1) infinite;animation-play-state:paused;animation-delay:-.7s}
@keyframes sk{0%{transform:translate(0)}20%{transform:translate(-7px,2px)}40%{transform:translate(5px,-3px)}
  60%{transform:translate(-3px,1px)}80%{transform:translate(6px,2px)}100%{transform:translate(0)}}
@keyframes sk2{0%{transform:translate(0)}20%{transform:translate(6px,-2px)}40%{transform:translate(-5px,3px)}
  60%{transform:translate(4px,-1px)}80%{transform:translate(-6px,-2px)}100%{transform:translate(0)}}
.band{position:absolute;left:-10%;width:120%;height:10px;background:#07070b;
  mix-blend-mode:multiply;animation:band 2.2s steps(1) infinite;animation-play-state:paused;animation-delay:-1.1s}
@keyframes band{0%{top:10%}25%{top:52%}50%{top:28%}75%{top:70%}100%{top:10%}}`,
    body: `<div class="stage"><span class="l">GLITCH</span><span class="r">GLITCH</span><span class="b">GLITCH</span><div class="band"></div></div>`,
  },

  'neon-trail': {
    name: '霓虹光轨',
    css: `body{margin:0;background:#05060a;overflow:hidden}canvas{display:block}`,
    body: `<canvas id="c" width="${W}" height="${H}"></canvas>
<script>
const cv=document.getElementById('c'),x=cv.getContext('2d'),W=${W},H=${H};
let t=0;
function draw(){
  x.fillStyle='rgba(5,6,10,.16)';x.fillRect(0,0,W,H);t+=0.012;
  for(let i=0;i<3;i++){
    const col=['#00e5ff','#ff2d95','#c6ff00'][i];
    x.beginPath();
    for(let px=0;px<W;px+=4){
      const py=H/2+Math.sin(px*0.012+t*1.6+i*2.1)*90*Math.sin(t*0.4+i)
        +Math.sin(px*0.031+t*2.4+i)*26;
      px===0?x.moveTo(px,py):x.lineTo(px,py)}
    x.strokeStyle=col;x.lineWidth=2.2;x.shadowColor=col;x.shadowBlur=18;x.stroke();
  }
  x.shadowBlur=0;
  requestAnimationFrame(draw)}
draw()
</script>`,
  },

  'isometric': {
    name: '等距几何',
    css: `body{margin:0;background:#eef1f6;overflow:hidden;display:grid;place-items:center}
.scene{transform:rotateX(58deg) rotateZ(45deg);transform-style:preserve-3d;animation:turn 16s linear infinite;
  animation-play-state:paused;animation-delay:-3s}
@keyframes turn{to{transform:rotateX(58deg) rotateZ(405deg)}}
.blk{position:absolute;width:130px;height:130px;border-radius:6px;box-shadow:0 0 0 1px rgba(20,30,60,.08)}
.b1{background:linear-gradient(145deg,#4f6bff,#2a3fb8);transform:translateZ(52px)}
.b2{background:linear-gradient(145deg,#ff7a59,#d9412b);transform:translate3d(96px,96px,30px)}
.b3{background:linear-gradient(145deg,#2fd39a,#16a374);transform:translate3d(-96px,96px,86px)}
.b4{background:#c9d2e6;transform:translate3d(0,0,-6px);width:300px;height:300px;left:-150px;top:-150px;opacity:.55}`,
    body: `<div class="scene"><div class="blk b4"></div><div class="blk b1"></div><div class="blk b2"></div><div class="blk b3"></div></div>`,
  },

  'grid-wave': {
    name: '网格波动',
    css: `body{margin:0;background:#0a0e18;display:grid;place-items:center;overflow:hidden}
.dot{fill:#4f7dff}`,
    body: `<svg width="${W}" height="${H}" id="s"></svg>
<script>
const W=${W},H=${H},g=12,ox=(W-g*44)/2,oy=(H-g*30)/2;
let html='';
for(let i=0;i<44;i++)for(let j=0;j<30;j++){
  const cx=ox+i*g,cy=oy+j*g,dx=i-22,dy=j-15,d=Math.hypot(dx,dy);
  const ph=Math.max(0,1-Math.abs(((d*0.55)%7)-3.2)/3.2);
  const r=1.2+ph*4.2, op=.16+ph*.84;
  html+='<circle class="dot" cx="'+cx+'" cy="'+cy+'" r="'+r.toFixed(1)+'" opacity="'+op.toFixed(2)+'"/>'}
document.getElementById('s').innerHTML=html
</script>`,
  },

  'morph-blob': {
    name: '形状变形',
    css: `body{margin:0;background:#120c1f;display:grid;place-items:center;overflow:hidden}
.blob{width:330px;height:330px;
  background:conic-gradient(from 210deg,#ff5f9e,#a06bff,#3bb2f6,#42e695,#ff5f9e);
  border-radius:62% 38% 46% 54% / 55% 42% 58% 45%;
  filter:blur(1px) saturate(1.1);box-shadow:0 30px 90px rgba(160,107,255,.42);
  animation:wob 9s ease-in-out infinite;animation-play-state:paused;animation-delay:-2.4s}
@keyframes wob{0%,100%{border-radius:62% 38% 46% 54% / 55% 42% 58% 45%;transform:rotate(0) scale(1)}
  33%{border-radius:44% 56% 62% 38% / 38% 58% 42% 62%;transform:rotate(14deg) scale(1.04)}
  66%{border-radius:53% 47% 39% 61% / 61% 39% 55% 45%;transform:rotate(-10deg) scale(.97)}}
.ring{position:absolute;width:430px;height:430px;border:1px dashed rgba(255,255,255,.22);border-radius:50%}`,
    body: `<div class="ring"></div><div class="blob"></div>`,
  },

  'grain-noise': {
    name: '噪点颗粒',
    css: `body{margin:0;background:#101010;display:grid;place-items:center;overflow:hidden;font-family:system-ui}
.t{font-size:110px;font-weight:900;letter-spacing:-4px;color:#f5f5f5;
  text-shadow:0 0 60px rgba(255,255,255,.18)}
.n{position:absolute;inset:0;opacity:.5;mix-blend-mode:overlay;
  background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='f'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/></filter><rect width='160' height='160' filter='url(%23f)' opacity='0.55'/></svg>")}
.v{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,transparent 35%,rgba(0,0,0,.72) 100%)}
.bar{position:absolute;bottom:0;left:0;right:0;height:8px;
  background:repeating-linear-gradient(90deg,#f5f5f5 0 6px,transparent 6px 14px);opacity:.5}`,
    body: `<div class="t">NOISE</div><div class="n"></div><div class="v"></div><div class="bar"></div>`,
  },

  'sheen-sweep': {
    name: '光扫',
    css: `body{margin:0;background:#0d1117;display:grid;place-items:center;overflow:hidden}
.card{position:relative;width:420px;height:250px;border-radius:14px;overflow:hidden;
  background:linear-gradient(150deg,#1b2433,#0f1520);border:1px solid rgba(255,255,255,.09);
  box-shadow:0 24px 60px rgba(0,0,0,.5)}
.card h3{margin:0;padding:34px 30px;color:#e8eefc;font-family:system-ui;font-size:30px;font-weight:750;line-height:1.3}
.card p{margin:0;padding:0 30px;color:#8a97b0;font-family:system-ui;font-size:13.5px}
.sh{position:absolute;top:-60%;left:-70%;width:60%;height:220%;
  background:linear-gradient(100deg,transparent,rgba(255,255,255,.28),transparent);
  transform:rotate(8deg);animation:sweep 3.4s ease-in-out infinite;animation-play-state:paused;animation-delay:-1.15s}
@keyframes sweep{0%{left:-70%}55%,100%{left:120%}}
.edge{position:absolute;inset:0;border-radius:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.14)}`,
    body: `<div class="card"><h3>一眼看到重点</h3><p>斜向高光扫过，只扫一次、不循环刺眼</p><div class="sh"></div><div class="edge"></div></div>`,
  },

  'spring-physics': {
    name: '弹簧物理',
    css: `body{margin:0;background:#f6f4ef;display:grid;place-items:center;overflow:hidden}
.row{display:flex;gap:26px;align-items:flex-end;height:300px}
.ball{width:64px;height:64px;border-radius:50%;animation:hop 2.6s cubic-bezier(.34,1.56,.64,1) infinite;
  animation-play-state:paused}
.ball:nth-child(1){background:#e0533b;animation-delay:-.15s}
.ball:nth-child(2){background:#e8a33d;animation-delay:-.45s}
.ball:nth-child(3){background:#3f9c6d;animation-delay:-.75s}
.ball:nth-child(4){background:#3f6f9c;animation-delay:-1.05s}
.ball:nth-child(5){background:#7b4fa8;animation-delay:-1.35s}
@keyframes hop{0%,100%{transform:translateY(0) scaleY(.92) scaleX(1.06)}
  18%{transform:translateY(-150px) scaleY(1.06) scaleX(.95)}
  46%{transform:translateY(0) scaleY(.9) scaleX(1.08)}
  58%{transform:translateY(-24px)}72%{transform:translateY(0) scaleY(.96) scaleX(1.03)}}
.sh{position:absolute;bottom:88px;display:flex;gap:26px}
.sh i{width:58px;height:9px;border-radius:50%;background:rgba(60,50,40,.16);filter:blur(2px)}`,
    body: `<div class="row"><div class="ball"></div><div class="ball"></div><div class="ball"></div><div class="ball"></div><div class="ball"></div></div><div class="sh"><i></i><i></i><i></i><i></i><i></i></div>`,
  },

  'scroll-narrative': {
    name: '滚动叙事',
    css: `body{margin:0;background:#0b0d12;overflow:hidden;font-family:system-ui}
.stack{position:absolute;inset:0;display:grid;place-items:center}
.c{position:absolute;width:520px;height:300px;border-radius:16px;padding:30px;box-sizing:border-box;
  border:1px solid rgba(255,255,255,.1);box-shadow:0 -10px 50px rgba(0,0,0,.55)}
.c:nth-child(1){background:linear-gradient(160deg,#1d2a4a,#121a2c);transform:translateY(120px) scale(.84);opacity:.42}
.c:nth-child(2){background:linear-gradient(160deg,#243b2f,#12211a);transform:translateY(56px) scale(.92);opacity:.7}
.c:nth-child(3){background:linear-gradient(160deg,#3a2b44,#1d1626);transform:translateY(0) scale(1)}
.c h4{margin:0 0 10px;color:#fff;font-size:26px;font-weight:780;letter-spacing:-.5px}
.c p{margin:0;color:#a9b4c8;font-size:13.5px;line-height:1.7}
.k{position:absolute;right:30px;top:26px;font-family:ui-monospace,monospace;font-size:12px;color:#7d8aa3}
.bar{position:absolute;left:0;top:0;bottom:0;width:4px;background:linear-gradient(#3bb2f6,#a06bff)}`,
    body: `<div class="stack">
  <div class="c"><span class="k">02 / 03</span><h4>卡片叠上来</h4><p>sticky 固定 + 逐张 cover，滚动即叙事</p><div class="bar"></div></div>
  <div class="c"><span class="k">03 / 03</span><h4>不用一页页翻</h4><p>滚动位置直接驱动进度，上下混在一起读</p><div class="bar"></div></div>
  <div class="c"><span class="k">01 / 03</span><h4>一条线讲完</h4><p>scroll-driven animation：滚动量 = 时间轴</p><div class="bar"></div></div>
</div>`,
  },
}

let ok = 0
for (const [id, s] of Object.entries(STYLES)) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{width:${W}px;height:${H}px}
${s.css}
</style></head><body>${s.body}</body></html>`
  const f = join(TMP, id + '.html')
  writeFileSync(f, html, 'utf8')
  const png = join(OUT, id + '.png')
  try {
    execFileSync(EDGE, [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
      '--virtual-time-budget=4000',
      '--user-data-dir=' + join(TMP, '.ep-' + id),
      '--screenshot=' + png,
      '--window-size=' + W + ',' + H,
      'file:///' + f.replace(/\\/g, '/'),
    ], { stdio: 'ignore', timeout: 60000 })
    const { statSync } = await import('node:fs')
    const sz = statSync(png).size
    console.log(`  ✓ ${id.padEnd(20)} ${String(sz).padStart(7)}B  ${s.name}`)
    if (sz > 3000) ok++
  } catch (e) {
    console.log(`  ✗ ${id} 截图失败: ${String(e.message).slice(0, 60)}`)
  }
}
rmSync(TMP, { recursive: true, force: true })
console.log(`\n完成 ${ok}/${Object.keys(STYLES).length} 张 → ${OUT}`)
