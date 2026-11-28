/* Thư mục dữ liệu học (data/user: tiến độ, từ vựng, bài làm).
   Repo có vài bản sao làm việc (git worktree), ví dụ E:\ai-thucchien-hoc (bản học ổn định) và E:\ai-thucchien-chatbot
   (chỗ chatbot sửa). data/user bị .gitignore nên chỉ có ở thư mục dự án chính. Chạy server từ một bản sao phụ thì
   dùng luôn data/user của thư mục chính, để không bao giờ mở ra một thư mục dữ liệu rỗng (người dùng tưởng mất bài).
   TRAM_USER_DIR (server thử, test) luôn được ưu tiên. */
'use strict';
const fs = require('fs');
const path = require('path');

// Thư mục dự án chính của một worktree: <chính>/.git/worktrees/<tên> → <chính>. Không phải worktree phụ thì trả lại root.
function mainRepoDir(root) {
  try {
    const g = path.join(root, '.git');
    if (!fs.statSync(g).isFile()) return root;
    const m = fs.readFileSync(g, 'utf8').match(/^gitdir:\s*(.+)$/m);
    if (!m) return root;
    const gitdir = path.resolve(root, m[1].trim());
    if (path.basename(path.dirname(gitdir)) !== 'worktrees') return root;
    return path.dirname(path.dirname(path.dirname(gitdir)));
  } catch (e) { return root; }
}

function defaultUserDir(root, env) {
  const e = env || process.env;
  if (e.TRAM_USER_DIR) return e.TRAM_USER_DIR;
  const main = mainRepoDir(root);
  const mainUser = path.join(main, 'data', 'user');
  if (path.resolve(main) !== path.resolve(root) && fs.existsSync(mainUser)) return mainUser;
  return path.join(root, 'data', 'user');
}

module.exports = { mainRepoDir, defaultUserDir };
