import { writeFileSync, mkdirSync, existsSync, rmSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const OUT = 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-dsh/packages/dsh-design-workbench/covers/glass-gen'
const TMP = 'D:/github_project/ZhaoWen_GitHub维护/_design/.ggen2'
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
mkdirSync(OUT, { recursive: true })
if (existsSync(TMP)) rmSync(TMP, { recursive: true, force: true })
mkdirSync(TMP, { recursive: true })
const W = 1200, H = 750

// nailding1123/LiquidGlassDemo 的核心：SDF 距离场 → 法线 → 按距离偏移采样背景
// headless 跑不起 WebGL，用 Canvas2D 逐像素实现同一套算法
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{width:${W}px;height:${H}px;margin:0;background:#0a0c11;overflow:hidden}
canvas{display:block}
.tag{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);color:rgba(255,255,255,.5);
  font-size:11px;letter-spacing:.22em;font-family:Inter,system-ui,sans-serif}
</style></head><body>
<canvas id="c" width="${W}" height="${H}"></canvas>
<div class="tag">GLSL · SDF DISTANCE FIELD + REFRACTION</div>
<script>
const W=${W},H=${H};
const cv=document.getElementById('c'),ctx=cv.getContext('2d');
const img=ctx.createImageData(W,H), data=img.data;

// 背景：暗色 + 网格 + 三团柔光（会被玻璃折射）
function bg(x,y){
  const u=x/W, v=y/H;
  let r=10, g=12, b=17;
  // 网格
  const gx=Math.abs(((x% 44)+44)%44-22)/22, gy=Math.abs(((y%44)+44)%44-22)/22;
  if(gx>0.95||gy>0.95){ r+=14; g+=16; b+=22; }
  // 三团光
  const blobs=[[0.24,0.28,0.42,255,86,170],[0.76,0.30,0.40,60,200,255],[0.52,0.84,0.45,255,190,80]];
  for(const [bx,by,rad,cr,cg,cb] of blobs){
    const dx=(u-bx)*1.0, dy=(v-by)*1.35;
    const d=Math.sqrt(dx*dx+dy*dy)/rad;
    const k=Math.max(0,1-d); const kk=k*k*0.95;
    r+=cr*kk; g+=cg*kk; b+=cb*kk;
  }
  return [Math.min(255,r),Math.min(255,g),Math.min(255,b)];
}

// 圆角矩形 SDF（和原项目的 sdBox/sdRoundBox 一致）
function sdRoundBox(px,py,bx,by,rad){
  const qx=Math.abs(px)-bx+rad, qy=Math.abs(py)-by+rad;
  const ax=Math.max(qx,0), ay=Math.max(qy,0);
  return Math.hypot(ax,ay)+Math.min(Math.max(qx,qy),0)-rad;
}

const BX=0.44, BY=0.27, RR=0.17, E=0.0015;
for(let y=0;y<H;y++){
  for(let x=0;x<W;x++){
    // 归一化到「高度=1」，保持形状不随窗口变形
    const px=(x-0.5*W)/H, py=(y-0.5*H)/H;
    const d=sdRoundBox(px,py,BX,BY,RR);
    let col;
    if(d<0){
      // 法线 = SDF 的梯度
      const nx=(sdRoundBox(px+E,py,BX,BY,RR)-sdRoundBox(px-E,py,BX,BY,RR))/(2*E);
      const ny=(sdRoundBox(px,py+E,BX,BY,RR)-sdRoundBox(px,py-E,BX,BY,RR))/(2*E);
      const len=Math.hypot(nx,ny)||1;
      // 越靠边折射越强（原 demo：offset = normal * (1-distance) * scale）
      const depth=Math.min(1,-d/0.30);
      const off=depth*0.055;
      const sx=x+(nx/len)*off*H*1.6, sy=y+(ny/len)*off*H*1.6;
      col=bg(sx,sy);
      // 边缘高光（原 demo 的 edgeRatio）
      const edge=Math.max(0,1-Math.abs(d)/0.045);
      col=[Math.min(255,col[0]+edge*150),Math.min(255,col[1]+edge*195),Math.min(255,col[2]+edge*255)];
      // 玻璃整体压一点，像有厚度
      col=[col[0]*0.94+8,col[1]*0.94+10,col[2]*0.94+14];
    } else {
      col=bg(x,y);
    }
    const i=(y*W+x)*4;
    data[i]=col[0]; data[i+1]=col[1]; data[i+2]=col[2]; data[i+3]=255;
  }
}
ctx.putImageData(img,0,0);
</script></body></html>`

const f = join(TMP, 'sdf.html')
writeFileSync(f, html, 'utf8')
const png = join(OUT, 'nailding-liquidglass-sdf.png')
try {
  execFileSync(EDGE, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--virtual-time-budget=25000', '--user-data-dir=' + join(TMP, '.ep'),
    '--screenshot=' + png, '--window-size=' + W + ',' + H, 'file:///' + f.replace(/\\/g, '/')],
    { stdio: 'ignore', timeout: 120000 })
  console.log('生成', (statSync(png).size / 1024).toFixed(0), 'KB')
} catch (e) {
  console.log('FAIL', String(e.message).slice(0, 60))
}
