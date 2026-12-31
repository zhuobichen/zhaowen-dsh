import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'

for (const pkg of ['dsh-done-toast', 'dsh-schedule-badges']) {
  const root = new URL('../packages/' + pkg + '/', import.meta.url)
  const { readBody } = await import(new URL('request-body.js', root))

  test(pkg + ' reads UTF-8 split across chunks and ships the reader', async () => {
    const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))
    assert.ok(manifest.files.includes('request-body.js'))
    const req = new EventEmitter()
    const bytes = Buffer.from('完成')
    const result = readBody(req, bytes.length)
    req.emit('data', bytes.subarray(0, 2))
    req.emit('data', bytes.subarray(2))
    req.emit('end')
    req.emit('close')
    assert.equal(await result, '完成')
    assert.deepEqual(req.eventNames(), [])
  })

  for (const [event, status] of [['aborted', 400], ['close', 400], ['error', 400], ['data', 413], ['timeout', 408]]) {
    test(pkg + ' settles on ' + event, async () => {
      const req = new EventEmitter()
      const result = readBody(req, 2, 20)
      if (event !== 'timeout') req.emit(event, Buffer.from('字'))
      if (event === 'aborted') req.emit('error', new Error('late stream error'))
      await assert.rejects(result, { status })
      assert.equal(req.listenerCount('data'), 0)
      req.emit('close')
      assert.deepEqual(req.eventNames(), [])
    })
  }
}
