// node tests/recordings.test.js
const assert = require('assert');
const path = require('path');
const R = require('../server/recordings.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }
const webm = n => Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(n)]);

t('tên file ghi âm', () => {
  assert.strictEqual(R.recordingName('mwz5abc12', 0), 'mwz5abc12-0.webm');
  assert.strictEqual(R.recordingName('mwz5abc12', '2'), 'mwz5abc12-2.webm');
  ['../etc', 'a/b', 'ABCDEF', 'ab', 'x'.repeat(41), 'abc\\def', '', null, undefined, 'abcd.webm'].forEach(id => assert.strictEqual(R.recordingName(id, 0), null, String(id)));
  [-1, 10, 1.5, '1a', ' 1', NaN, null, '../1'].forEach(i => assert.strictEqual(R.recordingName('abcd1234', i), null, String(i)));
});

t('đường dẫn luôn nằm trong thư mục ghi âm', () => {
  const dir = path.join('C:', 'tmp', 'user', 'recordings');
  assert.strictEqual(R.recordingPath(dir, 'abcd1234', 1), path.resolve(dir, 'abcd1234-1.webm'));
  assert.strictEqual(R.recordingPath(dir, '..', 1), null);
  assert.strictEqual(R.recordingPath(dir, '../../x', 1), null);
  assert.strictEqual(R.recordingPath(dir, '..\\..\\x', 1), null);
});

t('giải mã base64 và kiểm WebM', () => {
  const ok = R.decodeAudio('data:audio/webm;codecs=opus;base64,' + webm(100).toString('base64'));
  assert.ok(ok.buf && ok.buf.length === 104);
  assert.ok(R.decodeAudio(webm(100).toString('base64')).buf);
  assert.ok(R.decodeAudio(Buffer.from('RIFF0000WAVEfmt xxxxxxxx').toString('base64')).error); // không phải WebM
  assert.ok(R.decodeAudio('data:audio/webm,abc').error);
  assert.ok(R.decodeAudio('!!!notbase64').error);
  assert.ok(R.decodeAudio('').error);
  assert.ok(R.decodeAudio(123).error);
  assert.ok(R.decodeAudio(webm(2000).toString('base64'), 1000).error); // quá lớn
});

t('xóa bản ghi cũ nhất khi vượt dung lượng', () => {
  const files = [{ name: 'c', size: 40, mtime: 3 }, { name: 'a', size: 50, mtime: 1 }, { name: 'b', size: 30, mtime: 2 }];
  assert.deepStrictEqual(R.pickToDelete(files, 200), []);
  assert.deepStrictEqual(R.pickToDelete(files, 70), ['a']);
  assert.deepStrictEqual(R.pickToDelete(files, 39), ['a', 'b', 'c']);
});

console.log(pass + ' test ghi âm đạt');
