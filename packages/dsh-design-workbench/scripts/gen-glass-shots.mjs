/**
 * 给「没有官方效果图」的 4 个仓库，按它们各自的实现方式渲染一张效果示意。
 * 不是随手画：每条用的技法是该项目 README 里写的路线。
 */
import { writeFileSync, mkdirSync, existsSync, rmSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const OUT = 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-dsh/packages/dsh-design-workbench/covers/glass-gen'
const TMP = 'D:/github_project/ZhaoWen_GitHub维护/_design/.ggen'
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
mkdirSync(OUT, { recursive: true })
if (existsSync(TMP)) rmSync(TMP, { recursive: true, force: true })
mkdirSync(TMP, { recursive: true })
const W = 1200, H = 750

const PAGES = {
  // shuding/liquid-glass：README 写的是 SVG 位移图（feTurbulence + feDisplacementMap）
  'shuding-liquid-glass': `
<style>
body{margin:0;background:#0b0d12;overflow:hidden;font-family:Inter,system-ui,sans-serif}
.scene{position:absolute;inset:0}
.bg{position:absolute;inset:-10%;
  background:
    repeating-linear-gradient(0deg,rgba(255,255,255,.10) 0 1px,transparent 1px 44px),
    repeating-linear-gradient(90deg,rgba(255,255,255,.10) 0 1px,transparent 1px 44px),
    radial-gradient(closest-side at 26% 28%,#ff7ac6 0%,rgba(255,122,198,0) 62%),
    radial-gradient(closest-side at 76% 30%,#5ad1ff 0%,rgba(90,209,255,0) 60%),
    radial-gradient(closest-side at 54% 82%,#ffd166 0%,rgba(255,209,102,0) 58%),
    #0b0d12;
  filter:blur(2px) saturate(1.2)}
.glass{position:absolute;left:50%;top:50%;width:560px;height:320px;transform:translate(-50%,-50%);
  border-radius:28px;overflow:hidden;isolation:isolate;
  box-shadow:0 30px 80px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.35)}
/* 玻璃里复制同一套底，再用 SVG 位移图把它「弯」一下 */
.bend{position:absolute;inset:-16%;
  background:inherit;background:repeating-linear-gradient(0deg,rgba(255,255,255,.14) 0 1px,transparent 1px 48px),
    repeating-linear-gradient(90deg,rgba(255,255,255,.14) 0 1px,transparent 1px 48px),
    radial-gradient(closest-side at 26% 28%,#ff7ac6 0%,rgba(255,122,198,0) 62%),
    radial-gradient(closest-side at 76% 30%,#5ad1ff 0%,rgba(90,209,255,0) 60%),
    radial-gradient(closest-side at 54% 82%,#ffd166 0%,rgba(255,209,102,0) 58%),#0b0d12;
  filter:url(#disp) blur(1px) saturate(1.5) brightness(1.15)}
.frost{position:absolute;inset:0;background:rgba(255,255,255,.07);backdrop-filter:blur(1px)}
.rim{position:absolute;inset:0;box-shadow:inset 0 1px 0 rgba(255,255,255,.6),inset 0 -1px 0 rgba(0,0,0,.4),
  inset 1px 0 0 rgba(255,255,255,.25),inset -1px 0 0 rgba(255,255,255,.2)}
.t{position:absolute;left:34px;bottom:30px;color:#fff;font-weight:800;font-size:26px;letter-spacing:-.01em;text-shadow:0 2px 16px rgba(0,0,0,.7)}
.t small{display:block;font-weight:500;font-size:11px;letter-spacing:.22em;opacity:.75;margin-top:6px}
</style>
<svg width="0" height="0" style="position:absolute"><filter id="disp" x="-25%" y="-25%" width="150%" height="150%">
  <feTurbulence type="fractalNoise" baseFrequency="0.012 0.008" numOctaves="2" seed="4" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="34" xChannelSelector="R" yChannelSelector="G"/>
</filter></svg>
<div class="scene"><div class="bg"></div>
  <div class="glass"><div class="bend"></div><div class="frost"></div><div class="rim"></div>
    <div class="t">Copy-paste Liquid Glass<small>SVG · FE TURBULENCE + DISPLACEMENT</small></div>
  </div>
</div>`,

  // serhatsayat/liquid-glass-js：README 写的是 Apple 风 glass morphism 组件（CSS backdrop-filter）
  'serhatsayat-liquid-glass-js': `
<style>
body{margin:0;background:#0e1117;overflow:hidden;font-family:Inter,system-ui,sans-serif}
.bg{position:absolute;inset:0;
  background:
    radial-gradient(closest-side at 22% 24%,#7c5cff 0%,rgba(124,92,255,0) 58%),
    radial-gradient(closest-side at 78% 30%,#20c9a0 0%,rgba(32,201,160,0) 56%),
    radial-gradient(closest-side at 52% 88%,#ff8a4c 0%,rgba(255,138,76,0) 60%),#0e1117;
  filter:saturate(1.1)}
.card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:520px;
  border-radius:26px;padding:30px 32px;box-sizing:border-box;
  /* 这就是这个库的核心：backdrop-filter + 半透明 + 1px 亮边 */
  background:rgba(255,255,255,.10);
  -webkit-backdrop-filter:blur(18px) saturate(180%);
  backdrop-filter:blur(18px) saturate(180%);
  border:1px solid rgba(255,255,255,.22);
  box-shadow:0 24px 60px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.45)}
.card h2{margin:0 0 10px;color:#fff;font-size:24px;font-weight:780;letter-spacing:-.01em}
.card p{margin:0;color:rgba(255,255,255,.72);font-size:13.5px;line-height:1.75}
.btns{display:flex;gap:10px;margin-top:22px}
.btn{padding:9px 18px;border-radius:12px;font-size:13px;font-weight:600;color:#fff;
  background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);
  -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.btn.pri{background:rgba(124,92,255,.55);border-color:rgba(160,140,255,.6)}
.badge{position:absolute;left:50%;top:calc(50% - 210px);transform:translateX(-50%);
  color:rgba(255,255,255,.55);font-size:11px;letter-spacing:.24em}
</style>
<div class="bg"></div>
<div class="badge">CSS BACKDROP-FILTER · GLASS MORPHISM</div>
<div class="card">
  <h2>Liquid Glass Card</h2>
  <p>Apple-inspired glass morphism for the web. Zero dependencies — pure JavaScript and CSS, built on backdrop blur, transparency and fluid animation.</p>
  <div class="btns"><div class="btn pri">Get Started</div><div class="btn">Docs</div></div>
</div>`,

  // lucasromerodb/liquid-glass-effect-macos：macOS 窗口级玻璃（侧边栏 + 工具栏半透明）
  'lucasromerodb-liquid-glass-macos': `
<style>
body{margin:0;overflow:hidden;font-family:-apple-system,Inter,system-ui,sans-serif}
.desk{position:absolute;inset:0;
  background:
    radial-gradient(closest-side at 18% 20%,#f6b26b 0%,rgba(246,178,107,0) 60%),
    radial-gradient(closest-side at 82% 26%,#7aa2f7 0%,rgba(122,162,247,0) 58%),
    radial-gradient(closest-side at 60% 90%,#8f6bd2 0%,rgba(143,107,210,0) 62%),#1b1f2a}
.win{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:780px;height:460px;
  border-radius:14px;overflow:hidden;display:flex;
  box-shadow:0 40px 90px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.18);
  background:rgba(30,34,44,.55);-webkit-backdrop-filter:blur(24px) saturate(170%);backdrop-filter:blur(24px) saturate(170%)}
.side{width:210px;padding:14px 12px;box-sizing:border-box;
  background:rgba(255,255,255,.07);border-right:1px solid rgba(255,255,255,.10)}
.dots{display:flex;gap:7px;margin-bottom:16px}
.dots i{width:11px;height:11px;border-radius:50%;display:block}
.side .it{padding:7px 9px;border-radius:8px;color:rgba(255,255,255,.72);font-size:12.5px;margin-bottom:3px}
.side .it.on{background:rgba(255,255,255,.18);color:#fff}
.main{flex:1;padding:20px 24px;box-sizing:border-box}
.main h3{margin:0 0 6px;color:#fff;font-size:19px;font-weight:700}
.main p{margin:0 0 18px;color:rgba(255,255,255,.6);font-size:12.5px;line-height:1.7}
.tile{height:88px;border-radius:10px;margin-bottom:10px;
  background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.14);
  display:flex;align-items:center;padding:0 16px;color:rgba(255,255,255,.85);font-size:13px}
.tag{position:absolute;left:50%;bottom:calc(50% - 280px);transform:translateX(-50%);
  color:rgba(255,255,255,.5);font-size:11px;letter-spacing:.22em}
</style>
<div class="desk"></div>
<div class="win">
  <div class="side">
    <div class="dots"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i></div>
    <div class="it on">Liquid Glass</div><div class="it">Frosted</div><div class="it">Refraction</div>
    <div class="it">Blur scale</div><div class="it">Tint color</div>
  </div>
  <div class="main">
    <h3>Window-level glass</h3>
    <p>Real-time frosted glass and liquid-like refraction for macOS windows — sidebar and toolbar sample the desktop behind them.</p>
    <div class="tile">.liquidGlassBackground(cornerRadius: 18)</div>
    <div class="tile">updateMode: .continuous(interval: 0.05)</div>
    <div class="tile">blurScale: 1.6 · tintColor: .white.opacity(0.08)</div>
  </div>
</div>
<div class="tag">MACOS · SWIFTUI + METAL SHADER</div>`,

  // nailding1123/LiquidGlassDemo：README 是 GLSL SDF 玻璃（法线 + 距离场折射）
  'nailding-liquidglass-sdf': `
<style>
body{margin:0;overflow:hidden;font-family:Inter,system-ui,sans-serif;background:#0a0c11}
canvas{display:block}
.tag{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);color:rgba(255,255,255,.5);
  font-size:11px;letter-spacing:.22em;font-family:Inter,system-ui,sans-serif}
</style>
<canvas id="c" width="${W}" height="${H}"></canvas>
<div class="tag">GLSL · SDF DISTANCE FIELD + REFRACTION</div>
<script>
const cv=document.getElementById('c'),gl=cv.getContext('webgl');
if(gl){
const vs='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
/* 距离场 + 法线 + 按距离偏移采样：这就是那个 demo 的核心三段 */
const fs=\`
precision highp float;
uniform vec2 R;
float sdRoundBox(vec2 p, vec2 b, float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
vec3 scene(vec2 uv){
  vec3 col=vec3(0.05,0.06,0.08);
  float g=step(.5,fract(uv.x*22.))*step(.5,fract(uv.y*22.));
  col+=vec3(0.06,0.07,0.10)*g;
  col+=vec3(0.45,0.25,0.55)*smoothstep(.9,.0,length(uv-vec2(-.45,.25)));
  col+=vec3(0.10,0.55,0.65)*smoothstep(.9,.0,length(uv-vec2(.55,.30)));
  col+=vec3(0.65,0.45,0.15)*smoothstep(1.0,.0,length(uv-vec2(.05,-.55)));
  return col;
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;
  vec2 p=uv-vec2(0.0,0.0);
  float d=sdRoundBox(p,vec2(.42,.26),.16);
  float aa=fwidth(d)*1.2;
  float inside=smoothstep(aa,-aa,d);
  vec2 n=normalize(vec2(dFdx(d),dFdy(d))+1e-6);
  float edge=smoothstep(.06,.0,abs(d));
  vec2 off=n*edge*.30;
  vec3 bg=scene(uv+off);
  vec3 glass=mix(scene(uv),bg,.92);
  glass+=vec3(.10)*smoothstep(.25,.0,abs(d-.02));
  glass+=vec3(.55,.75,.95)*edge*.55;
  vec3 col=mix(scene(uv),glass,inside);
  gl_FragColor=vec4(col,1.);
}\`;
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o};
const pr=gl.createProgram();
gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));
gl.linkProgram(pr);gl.useProgram(pr);
const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);
gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
gl.uniform2f(gl.getUniformLocation(pr,'R'),cv.width,cv.height);
gl.drawArrays(gl.TRIANGLES,0,3);
}
</script>`,
}

for (const [id, body] of Object.entries(PAGES)) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{width:${W}px;height:${H}px;position:relative}</style></head><body>${body}</body></html>`
  const f = join(TMP, id + '.html')
  writeFileSync(f, html, 'utf8')
  const png = join(OUT, id + '.png')
  try {
    execFileSync(EDGE, ['--headless=new', '--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader',
      '--disable-gpu-sandbox', '--hide-scrollbars', '--no-first-run', '--virtual-time-budget=5000',
      '--user-data-dir=' + join(TMP, '.ep-' + id), '--screenshot=' + png,
      '--window-size=' + W + ',' + H, 'file:///' + f.replace(/\\/g, '/')], { stdio: 'ignore', timeout: 90000 })
    console.log(id.padEnd(36), (statSync(png).size / 1024).toFixed(0) + ' KB')
  } catch (e) {
    console.log(id.padEnd(36), 'FAIL', String(e.message).slice(0, 50))
  }
}
