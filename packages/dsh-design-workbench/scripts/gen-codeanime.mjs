/**
 * 生成「代码生动漫」12 种风格的定格样张。
 * 每种都是纯 CSS/SVG/Canvas 实现——动漫视觉语言里能落成代码的那部分。
 */
import { writeFileSync, mkdirSync, existsSync, rmSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const OUT = 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/codeanime'
const TMP = 'D:/github_project/ZhaoWen_GitHub维护/_design/.anime-tmp'
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true })
if (existsSync(TMP)) rmSync(TMP, { recursive: true, force: true })
mkdirSync(TMP, { recursive: true })
const W = 800, H = 500

const STYLES = {
  'cel-shading': {
    name: '赛璐璐平涂',
    css: `body{margin:0;background:#bfe3f7;overflow:hidden;position:relative}
.sky{position:absolute;inset:0;background:linear-gradient(#8ed0f0,#d9f0fb 55%,#f6fbff)}
.sun{position:absolute;right:120px;top:90px;width:120px;height:120px;border-radius:50%;
  background:radial-gradient(circle,#fff 30%,#ffe9a8 60%,rgba(255,233,168,0) 72%)}
.h1,.h2,.h3{position:absolute;left:-10%;width:120%;border-radius:45% 55% 0 0/100% 100% 0 0}
.h3{height:190px;bottom:0;background:#2f6b5f}
.h2{height:150px;bottom:56px;background:#4b8c78}
.h1{height:108px;bottom:120px;background:#6fae94}
/* 赛璐璐的关键：每层只有两个色阶，中间是硬边界，没有渐变过渡 */`,
    body: `<div class="sky"></div><div class="sun"></div>
<div class="h3"></div><div class="h2"></div><div class="h1"></div>`,
  },

  'impact-lines': {
    name: '速度线爆发',
    css: `body{margin:0;background:#fff;display:grid;place-items:center;overflow:hidden}
.rays{position:absolute;inset:-20%;background:repeating-conic-gradient(from 0deg at 50% 50%,
  #111 0deg 0.7deg, transparent 0.7deg 4.2deg);-webkit-mask-image:radial-gradient(circle at 50% 50%,transparent 20%,#000 42%);
  mask-image:radial-gradient(circle at 50% 50%,transparent 20%,#000 42%)}
.core{position:relative;font-family:system-ui;font-weight:900;font-size:120px;letter-spacing:-6px;
  color:#fff;-webkit-text-stroke:5px #111;text-shadow:8px 8px 0 #ff4d3d;transform:rotate(-4deg)}`,
    body: `<div class="rays"></div><div class="core">ドン!</div>`,
  },

  'screentone': {
    name: '网点灰阶',
    css: `body{margin:0;background:#fff;display:grid;place-items:center;overflow:hidden}
.circle{width:340px;height:340px;border-radius:50%;position:relative;
  background:radial-gradient(circle at 35% 32%,#fff 0 18%,#bbb 42%,#333 78%,#111 100%);
  overflow:hidden;border:3px solid #111}
.dots{position:absolute;inset:0;
  background-image:radial-gradient(#111 1.3px,transparent 1.4px);background-size:7px 7px;
  -webkit-mask-image:linear-gradient(135deg,transparent 30%,#000 62%);
  mask-image:linear-gradient(135deg,transparent 30%,#000 62%);opacity:.75}
.hatch{position:absolute;inset:28%;border-radius:50%;
  background:repeating-linear-gradient(45deg,#111 0 1.5px,transparent 1.5px 6px);opacity:.5}
.spark{position:absolute;background:#fff;border-radius:50%}`,
    body: `<div class="circle"><div class="dots"></div><div class="hatch"></div>
  <div class="spark" style="left:28%;top:24%;width:46px;height:46px;filter:blur(2px)"></div>
  <div class="spark" style="left:26%;top:22%;width:16px;height:16px"></div></div>`,
  },

  'bloom-sky': {
    name: '新海诚光',
    css: `body{margin:0;overflow:hidden;position:relative;background:#0b1d33}
.sky{position:absolute;inset:0;background:
  linear-gradient(180deg,#123a63 0%,#2f6ea8 34%,#7fb8dc 64%,#ffd9a8 88%,#fff0d0 100%)}
.cloud{position:absolute;border-radius:50%;filter:blur(18px);background:rgba(255,255,255,.55)}
.c1{width:420px;height:80px;left:8%;top:46%}
.c2{width:300px;height:56px;left:52%;top:38%;opacity:.75}
.c3{width:520px;height:70px;left:-10%;top:62%;opacity:.6}
.bloom{position:absolute;left:64%;top:52%;width:460px;height:460px;transform:translate(-50%,-50%);
  background:radial-gradient(circle,rgba(255,244,214,.95) 0 8%,rgba(255,236,190,.55) 22%,rgba(255,214,150,0) 58%)}
.streak{position:absolute;height:2px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.8),transparent)}
.lens{position:absolute;border-radius:50%;border:1px solid rgba(255,255,255,.28)}`,
    body: `<div class="sky"></div><div class="cloud c1"></div><div class="cloud c2"></div><div class="cloud c3"></div>
<div class="bloom"></div>
<div class="streak" style="left:46%;top:50%;width:340px;transform:rotate(-12deg)"></div>
<div class="streak" style="left:40%;top:58%;width:220px;transform:rotate(-12deg);opacity:.6"></div>
<div class="lens" style="left:22%;top:24%;width:70px;height:70px;opacity:.5"></div>
<div class="lens" style="left:14%;top:36%;width:36px;height:36px;opacity:.7"></div>`,
  },

  'sakura-fall': {
    name: '樱吹雪',
    css: `body{margin:0;overflow:hidden;background:radial-gradient(ellipse at 50% 30%,#2a1830,#120a18 70%)}
canvas{display:block;position:absolute;inset:0}`,
    body: `<canvas id="c" width="${W}" height="${H}"></canvas>
<script>
const cv=document.getElementById('c'),x=cv.getContext('2d'),W=${W},H=${H};
const P=[];for(let i=0;i<70;i++){P.push({x:Math.random()*W,y:Math.random()*H,s:3+Math.random()*7,
  vy:.4+Math.random()*1.1,vx:-.35-Math.random()*.6,r:Math.random()*6.28,vr:(Math.random()-.5)*.05,o:.45+Math.random()*.5})}
let f=0;
function petal(px,py,s,rot,col){
  x.save();x.translate(px,py);x.rotate(rot);x.fillStyle=col;x.beginPath();
  x.moveTo(0,-s);x.bezierCurveTo(s*.9,-s*.5,s*.75,s*.6,0,s);x.bezierCurveTo(-s*.75,s*.6,-s*.9,-s*.5,0,-s);
  x.fill();x.restore()}
function draw(){f++;
  x.fillStyle='rgba(18,10,24,.35)';x.fillRect(0,0,W,H);
  for(const p of P){p.x+=p.vx+Math.sin((f+p.r*10)*.02)*.5;p.y+=p.vy;p.r+=p.vr;
    if(p.y>H+20){p.y=-20;p.x=Math.random()*W}if(p.x<-20)p.x=W+20;
    petal(p.x,p.y,p.s,p.r,'rgba(255,183,206,'+p.o+')')}
  requestAnimationFrame(draw)}
for(let i=0;i<60;i++){P.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.r+=p.vr});
  x.fillStyle='rgba(18,10,24,1)';x.fillRect(0,0,W,H);
  for(const p of P){petal(((p.x%W)+W)%W,((p.y%H)+H)%H,p.s,p.r,'rgba(255,183,206,'+p.o+')')}
  f++}
draw()
</script>`,
  },

  'speech-bubble': {
    name: '对白气泡',
    css: `body{margin:0;background:#fdf6e3;display:grid;place-items:center;overflow:hidden;font-family:system-ui}
.b{position:relative;max-width:520px;padding:26px 30px;background:#fff;border:3px solid #111;
  border-radius:22px;box-shadow:7px 7px 0 #111}
.b:after{content:'';position:absolute;left:56px;bottom:-22px;width:0;height:0;
  border:12px solid transparent;border-top-color:#111;border-left-width:0}
.b:before{content:'';position:absolute;left:60px;bottom:-14px;width:0;height:0;z-index:1;
  border:10px solid transparent;border-top-color:#fff;border-left-width:0}
.t{font-size:26px;font-weight:750;color:#111;line-height:1.45}
.who{position:absolute;right:26px;top:-20px;background:#ffd23d;border:2px solid #111;border-radius:999px;
  padding:3px 12px;font-size:12px;font-weight:700;color:#111}
.dots{display:flex;gap:6px;margin-top:14px}
.dots i{width:9px;height:9px;border-radius:50%;background:#111;opacity:.45}`,
    body: `<div class="b"><span class="who">老师</span>
<div class="t">「这个问题…你确定要现在问吗？」</div>
<div class="dots"><i></i><i></i><i></i></div></div>`,
  },

  'onomatopoeia': {
    name: '拟声字',
    css: `body{margin:0;background:#ffe8ef;display:grid;place-items:center;overflow:hidden}
.o{position:relative;font-family:system-ui;font-weight:900;font-size:150px;letter-spacing:-4px;
  color:#fff;transform:rotate(-9deg) scaleY(1.06);
  -webkit-text-stroke:14px #111;paint-order:stroke fill;
  text-shadow:12px 12px 0 #ff3d6e, 12px 12px 0 14px #111}
.small{position:absolute;font-family:system-ui;font-weight:900;font-size:34px;color:#111;
  transform:rotate(-9deg);left:-70px;top:-24px}
.sp{position:absolute;width:0;height:0;border:14px solid transparent;border-bottom-color:#111}`,
    body: `<div class="o">ゴゴゴ<span class="small">!!</span></div>
<div class="sp" style="left:18%;top:16%;transform:rotate(30deg)"></div>
<div class="sp" style="right:16%;bottom:18%;transform:rotate(-150deg)"></div>`,
  },

  'panel-grid': {
    name: '漫画分格',
    css: `body{margin:0;background:#111;overflow:hidden;display:grid;grid-template-columns:1.4fr 1fr;
  grid-template-rows:1fr .8fr;gap:8px;padding:8px;box-sizing:border-box;height:100vh}
.p{border:2px solid #000;position:relative;overflow:hidden}
.p1{background:linear-gradient(160deg,#ffd9a8,#ff9f6b)}
.p2{background:linear-gradient(200deg,#a8d8ff,#5f9fd8);grid-row:span 2}
.p3{background:linear-gradient(20deg,#cfc6ff,#8f7ce8)}
.p1:after,.p2:after,.p3:after{content:'';position:absolute;inset:0;
  background:repeating-linear-gradient(90deg,rgba(0,0,0,.06) 0 1px,transparent 1px 3px)}
.txt{position:absolute;left:14px;bottom:12px;font-family:system-ui;font-weight:800;font-size:15px;color:#111;
  background:#fff;border:2px solid #111;padding:2px 8px}`,
    body: `<div class="p p1"><span class="txt">01 · 起</span></div>
<div class="p p2"><span class="txt">02 · 承</span></div>
<div class="p p3"><span class="txt">03 · 转</span></div>`,
  },

  'eye-shine': {
    name: '眼眸高光',
    css: `body{margin:0;background:linear-gradient(150deg,#1a1d2e,#0b0d16);display:grid;place-items:center;overflow:hidden}
svg{width:520px}`,
    body: `<svg viewBox="0 0 520 300">
  <defs>
    <radialGradient id="iris" cx="50%" cy="42%" r="60%">
      <stop offset="0%" stop-color="#8fe3ff"/><stop offset="45%" stop-color="#2b8fd8"/>
      <stop offset="78%" stop-color="#124a86"/><stop offset="100%" stop-color="#06182e"/>
    </radialGradient>
    <linearGradient id="lid" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#3b2b45"/><stop offset="100%" stop-color="#1a1222"/>
    </linearGradient>
  </defs>
  <ellipse cx="260" cy="160" rx="150" ry="96" fill="url(#iris)"/>
  <ellipse cx="260" cy="160" rx="150" ry="96" fill="none" stroke="#0a1220" stroke-width="3"/>
  <ellipse cx="260" cy="152" rx="62" ry="74" fill="#0a1a2c" opacity=".85"/>
  <circle cx="286" cy="128" r="30" fill="#fff" opacity=".96"/>
  <circle cx="214" cy="196" r="13" fill="#fff" opacity=".7"/>
  <circle cx="318" cy="196" r="7" fill="#fff" opacity=".5"/>
  <path d="M96 150 Q260 26 424 150" fill="none" stroke="url(#lid)" stroke-width="26" stroke-linecap="round"/>
  <path d="M104 152 Q260 44 416 152" fill="none" stroke="#6b5470" stroke-width="4" stroke-linecap="round" opacity=".7"/>
  <path d="M120 250 Q260 300 400 250" fill="none" stroke="#2a2038" stroke-width="3" opacity=".6"/>
</svg>`,
  },

  'silhouette-glow': {
    name: '逆光剪影',
    css: `body{margin:0;overflow:hidden;background:#05070d;display:grid;place-items:center}
.bg{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 62%,#3d2a12 0%,#1a1220 42%,#05070d 78%)}
.sun{position:absolute;left:50%;top:62%;width:420px;height:420px;transform:translate(-50%,-50%);
  background:radial-gradient(circle,rgba(255,214,140,.95) 0 12%,rgba(255,160,80,.45) 30%,transparent 62%)}
svg{position:relative;width:360px;filter:drop-shadow(0 0 28px rgba(255,170,90,.85))}`,
    body: `<div class="bg"></div><div class="sun"></div>
<svg viewBox="0 0 360 420">
  <defs><linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#ffd08a"/><stop offset="55%" stop-color="#c96a2a"/>
    <stop offset="100%" stop-color="#2a1a12"/></linearGradient></defs>
  <path fill="url(#rim)" d="M180 40c26 0 44 20 44 48 0 16-6 28-14 36 28 10 52 34 62 66l10 190H72l10-190c10-32 34-56 62-66-8-8-14-20-14-36 0-28 18-48 50-48z"/>
  <path fill="#05070d" d="M180 56c20 0 32 16 32 38 0 14-5 24-12 30 26 9 48 31 57 60l8 176H95l8-176c9-29 31-51 57-60-7-6-12-16-12-30 0-22 12-38 32-38z"/>
</svg>`,
  },

  'focus-lines': {
    name: '集中线',
    css: `body{margin:0;background:#fff;display:grid;place-items:center;overflow:hidden}
.lines{position:absolute;inset:0;background:repeating-conic-gradient(from 12deg at 50% 46%,
  #111 0deg .35deg, transparent .35deg 9deg);
  -webkit-mask-image:radial-gradient(ellipse at 50% 46%,transparent 26%,#000 58%);
  mask-image:radial-gradient(ellipse at 50% 46%,transparent 26%,#000 58%);opacity:.85}
.ball{position:relative;width:150px;height:150px;border-radius:50%;
  background:radial-gradient(circle at 34% 30%,#fff 0 12%,#ffd23d 42%,#ff7a1a 78%,#c93a00 100%);
  box-shadow:0 0 0 6px #111,inset -14px -18px 30px rgba(0,0,0,.35)}
.sp{position:absolute;background:#111;border-radius:50%}`,
    body: `<div class="lines"></div><div class="ball"></div>
<div class="sp" style="left:24%;top:20%;width:7px;height:7px"></div>
<div class="sp" style="right:22%;top:28%;width:5px;height:5px"></div>
<div class="sp" style="left:30%;bottom:18%;width:6px;height:6px"></div>
<div class="sp" style="right:28%;bottom:22%;width:4px;height:4px"></div>`,
  },

  'effect-marks': {
    name: '情绪符号',
    css: `body{margin:0;background:#fff8f0;display:grid;place-items:center;overflow:hidden}
.box{position:relative;width:560px;height:320px}
.f{position:absolute;font-family:system-ui;font-weight:900;color:#111}
.sweat{width:26px;height:38px;background:linear-gradient(#bfe8ff,#5aa8e0);
  border-radius:50% 50% 50% 50%/60% 60% 40% 40%;border:2px solid #111;
  clip-path:polygon(50% 0,100% 62%,78% 100%,22% 100%,0 62%)}
.anger{width:56px;height:56px;border:5px solid #ff2b2b;border-radius:50%;position:relative}
.anger:before,.anger:after{content:'';position:absolute;background:#ff2b2b;border-radius:2px}
.anger:before{left:50%;top:8px;width:5px;height:34px;transform:translateX(-50%) rotate(0)}
.anger:after{left:50%;top:8px;width:5px;height:34px;transform:translateX(-50%) rotate(90deg)}
.spark{background:#ffd23d;clip-path:polygon(50% 0,62% 36%,100% 50%,62% 64%,50% 100%,38% 64%,0 50%,38% 36%);border:none}`,
    body: `<div class="box">
  <div class="f sweat" style="left:24%;top:16%;transform:rotate(14deg)"></div>
  <div class="f anger" style="left:62%;top:14%"></div>
  <div class="f spark" style="right:10%;bottom:16%;width:64px;height:64px"></div>
  <div class="f sweat" style="left:70%;bottom:30%;transform:rotate(-12deg);width:18px;height:26px"></div>
  <div class="f" style="left:12%;bottom:14%;font-size:22px;color:#7a6a5a">…え？</div>
</div>`,
  },
}

let ok = 0
for (const [id, s] of Object.entries(STYLES)) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{width:${W}px;height:${H}px;${s.css.includes('position:relative') ? '' : 'position:relative'}
${s.css}
</style></head><body>${s.body}</body></html>`
  const f = join(TMP, id + '.html')
  writeFileSync(f, html, 'utf8')
  const png = join(OUT, id + '.png')
  try {
    execFileSync(EDGE, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
      '--virtual-time-budget=4000', '--user-data-dir=' + join(TMP, '.ep-' + id), '--screenshot=' + png,
      '--window-size=' + W + ',' + H, 'file:///' + f.replace(/\\/g, '/')], { stdio: 'ignore', timeout: 60000 })
    const sz = statSync(png).size
    console.log(`  ✓ ${id.padEnd(18)} ${String(sz).padStart(7)}B  ${s.name}`)
    if (sz > 3000) ok++
  } catch (e) { console.log(`  ✗ ${id}: ${String(e.message).slice(0, 60)}`) }
}
rmSync(TMP, { recursive: true, force: true })
console.log(`\n完成 ${ok}/${Object.keys(STYLES).length} 张 → ${OUT}`)
