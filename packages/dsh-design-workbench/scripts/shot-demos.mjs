import { execFileSync } from 'node:child_process'
import { mkdirSync, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const OUT = 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-dsh/packages/dsh-design-workbench/covers/glass-demo'
const TMP = 'D:/github_project/ZhaoWen_GitHub维护/_design/.glshot'
mkdirSync(OUT, { recursive: true })
mkdirSync(TMP, { recursive: true })

const TARGETS = [
  ['gl-ybouane-liquidglass', 'https://liquid-glass.ybouane.com/'],
  ['gl-iyinchao-liquid-glass-studio', 'https://liquid-glass.yinchao.dev/'],
  ['gl-timmikeladze-glasscn', 'https://glasscn.app/'],
  ['gl-rdev-liquid-glass-react', 'https://liquid-glass.maxrovensky.com'],
  ['gl-archisvaze-liquid-glass', 'https://liquidglass.archisvaze.com/'],
]

for (const [id, url] of TARGETS) {
  const png = join(OUT, id + '.png')
  try {
    execFileSync(EDGE, [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
      '--virtual-time-budget=9000',
      '--user-data-dir=' + join(TMP, '.ep-' + id),
      '--screenshot=' + png,
      '--window-size=1200,750',
      url,
    ], { stdio: 'ignore', timeout: 90000 })
    const sz = existsSync(png) ? statSync(png).size : 0
    console.log('%-34s %7d B  %s' % (id, sz, url))
  } catch (e) {
    console.log('%-34s FAIL %s' % (id, String(e.message).slice(0, 50)))
  }
}
