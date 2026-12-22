const assert = require('assert')
const EventEmitter = require('events')
const fs = require('fs')
const vm = require('vm')

// Exercise the published entry point without changing the terminal's raw mode.
const source = fs.readFileSync(require.resolve('./build.js'), 'utf8')

function submit(options, address) {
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
  for (const char of address.split('').concat(['\t', '\r'])) {
    stdin.emit('data', Buffer.from(char))
  }
  assert.strictEqual(stdin.listenerCount('data'), 0)
  return result
}

async function test() {
  const domains = new Set(['Example.COM', 'EXample.org'])
  assert.strictEqual(await submit({ domains }, 'User@EX'), 'user@example.com')
  const preserve = { domains, forceLowerCase: false }
  assert.strictEqual(await submit(preserve, 'User@eX'), 'User@eXample.COM')
  assert.strictEqual(await submit(preserve, 'User@Example.o'), 'User@Example.org')
  assert.strictEqual(await submit(preserve, 'User@Other'), 'User@Other')
  assert.strictEqual(await submit({}, 'User@G'), 'user@gmail.com')
}

test().catch(error => {
  console.error(error)
  process.exitCode = 1
})
