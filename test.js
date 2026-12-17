const assert = require('assert')
const emailPrompt = require('./build')

async function run(chunks, options) {
  const stdin = process.stdin
  const original = stdin.setRawMode
  const rawModes = []
  stdin.setRawMode = mode => rawModes.push(mode)
  const initialListeners = stdin.listenerCount('data')
  try {
    const result = emailPrompt(options)
    for (const chunk of chunks) stdin.emit('data', Buffer.from(chunk))
    assert.strictEqual(stdin.listenerCount('data'), initialListeners,
      'the prompt should settle within the supplied input')
    assert.deepStrictEqual(rawModes, [true, stdin.isRaw])
    return await result
  } finally {
    stdin.setRawMode = original
    stdin.pause()
  }
}

async function test() {
  assert.strictEqual(await run(['foo@bar.com\r']), 'foo@bar.com')
  assert.strictEqual(await run(['foo@bar.com', '\r']), 'foo@bar.com')
  assert.strictEqual(await run(['foo@@bar.com\r']), 'foo@bar.com')
  assert.strictEqual(await run(['foo@', '@bar.com\r']), 'foo@bar.com')
  assert.strictEqual(await run(['foo@@bar.com\r'], { allowInvalidChars: true }), 'foo@@bar.com')
  assert.strictEqual(await run(['A@G\t\r']), 'a@gmail.com')
  assert.strictEqual(await run(['ac\x1b[Db\x1b[C\r']), 'abc')
  assert.strictEqual(await run(['ac\x1b[', 'Db\x1b', '[C\r']), 'abc')
  assert.strictEqual(await run(['test:', ':ignored'], { resolveChars: new Set(['::']) }), 'test')
  assert.strictEqual(await run(['test::ignored'], { resolveChars: new Set(['::']) }), 'test')
  for (const input of ['ac\x1b[Db\x1b[C\r', 'foo@@bar.com\r']) {
    const expected = input.startsWith('ac') ? 'abc' : 'foo@bar.com'
    for (let split = 1; split < input.length; split++) {
      assert.strictEqual(await run([input.slice(0, split), input.slice(split)]), expected)
    }
    assert.strictEqual(await run(Array.from(input)), expected)
  }
  await assert.rejects(run(['abc!', '!ignored'], { abortChars: new Set(['!!']) }), /User abort/)
  await assert.rejects(run(['abc\x03ignored']), /User abort/)
}

test().catch(error => {
  console.error(error)
  process.exitCode = 1
})
