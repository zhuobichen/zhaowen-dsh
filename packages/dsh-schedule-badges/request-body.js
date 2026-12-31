// These two plugins are installed independently. Their shared contract is
// tested together by scripts/request-body.test.mjs.
export function readBody(req, limit = 64 * 1024, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    const timer = setTimeout(() => fail(408, 'request timed out'), timeoutMs)
    const cleanup = () => {
      clearTimeout(timer)
      req.off('data', onData)
      req.off('end', onEnd)
      req.off('aborted', onAbort)
      req.off('close', onAbort)
    }
    const fail = (status, message) => {
      cleanup()
      chunks.length = 0
      reject(Object.assign(new Error(message), { status }))
    }
    const onAbort = () => fail(400, 'request interrupted')
    const onData = chunk => {
      size += Buffer.byteLength(chunk)
      if (size > limit) return fail(413, 'request too large')
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    }
    const onEnd = () => {
      cleanup()
      resolve(Buffer.concat(chunks).toString('utf8'))
    }
    // An aborted stream may emit error after aborted. Keep a one-shot
    // listener until close to handle that second event without retaining data.
    const onError = () => onAbort()
    req.once('error', onError)
    req.once('close', () => req.off('error', onError))
    req.once('aborted', onAbort)
    req.once('close', onAbort)
    req.once('end', onEnd)
    req.on('data', onData)
    if (req.destroyed && !req.readableEnded) onAbort()
  })
}
