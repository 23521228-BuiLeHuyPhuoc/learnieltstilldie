/* server/user-dir.js: chạy server từ bản sao phụ (git worktree) vẫn dùng data/user của thư mục dự án chính.
   Dựng repo git tạm có một worktree phụ, không đụng repo thật. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const U = require('../server/user-dir.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('✓ ' + name); }
  catch (e) { fail++; console.log('✗ ' + name + '\n  ' + (e && e.message)); }
}

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'user-dir-test-'));
const main = path.join(base, 'du-an');
const hoc = path.join(base, 'du-an-hoc');
const g = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
try {
  fs.mkdirSync(main);
  fs.writeFileSync(path.join(main, 'a.txt'), 'x');
  g(main, 'init', '-q');
  g(main, 'config', 'user.email', 'test@example.invalid'); g(main, 'config', 'user.name', 'Test');
  g(main, 'add', '-A'); g(main, 'commit', '-q', '-m', 'đầu');
  g(main, 'worktree', 'add', '-q', '--detach', hoc);

  t('thư mục chính: dùng data/user của chính nó', () => {
    assert.strictEqual(path.resolve(U.mainRepoDir(main)), path.resolve(main));
    assert.strictEqual(U.defaultUserDir(main, {}), path.join(main, 'data', 'user'));
  });
  t('bản sao phụ chưa có dữ liệu ở thư mục chính: dùng của chính nó', () => {
    assert.strictEqual(path.resolve(U.mainRepoDir(hoc)), path.resolve(main));
    assert.strictEqual(U.defaultUserDir(hoc, {}), path.join(hoc, 'data', 'user'));
  });
  t('bản sao phụ: dùng data/user thật của thư mục chính, không mở thư mục rỗng', () => {
    fs.mkdirSync(path.join(main, 'data', 'user'), { recursive: true });
    assert.strictEqual(path.resolve(U.defaultUserDir(hoc, {})), path.resolve(main, 'data', 'user'));
  });
  t('TRAM_USER_DIR (server thử, test) luôn được ưu tiên', () => {
    assert.strictEqual(U.defaultUserDir(hoc, { TRAM_USER_DIR: 'X:/tam' }), 'X:/tam');
    assert.strictEqual(U.defaultUserDir(main, { TRAM_USER_DIR: 'X:/tam' }), 'X:/tam');
  });
  t('thư mục không phải git: giữ nguyên', () => {
    const lone = path.join(base, 'le');
    fs.mkdirSync(lone);
    assert.strictEqual(U.mainRepoDir(lone), lone);
  });
} finally {
  try { g(main, 'worktree', 'remove', '--force', hoc); } catch (e) { /* bỏ qua */ }
  fs.rmSync(base, { recursive: true, force: true });
}
console.log(pass + ' test thư mục dữ liệu đạt, ' + fail + ' test lỗi');
if (fail) process.exitCode = 1;
