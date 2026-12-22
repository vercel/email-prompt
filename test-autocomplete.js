const assert = require('assert')
const EventEmitter = require('events')
const fs = require('fs')
const vm = require('vm')

// Exercise the published entry point without changing the terminal's raw mode.
const source = fs.readFileSync(require.resolve('./build.js'), 'utf8')

function submit(options, key) {
  const stdin = new EventEmitter()
  stdin.setRawMode = stdin.resume = stdin.pause = () => {}
  const context = {
    require,
    module: { exports: {} },
    exports: {},
    process: { stdin, stdout: { write() {} } }
  }
  vm.runInNewContext(source, context)
  const result = context.module.exports(options)
  for (const char of ['a', '@', 'g', key, '\r']) {
    stdin.emit('data', Buffer.from(char))
  }
  assert.strictEqual(stdin.listenerCount('data'), 0)
  return result
}

async function test() {
  const disabled = new Set()
  const custom = new Set(['!'])
  assert.strictEqual(await submit({ autocompleteChars: disabled }, '\r'), 'a@g')
  assert.strictEqual(await submit({ autocompleteChars: custom }, '!'), 'a@gmail.com')
  assert.strictEqual(await submit({ autoCompleteChars: custom }, '!'), 'a@gmail.com')
  assert.strictEqual(await submit({ autocompleteChars: custom, autoCompleteChars: disabled }, '!'), 'a@g')
  assert.strictEqual(await submit({}, '\t'), 'a@gmail.com')
}

test().catch(error => {
  console.error(error)
  process.exitCode = 1
})
