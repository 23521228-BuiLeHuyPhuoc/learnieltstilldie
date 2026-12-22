/* Phần 8 (Chặng 3 · nhóm nền tảng) · 3 bài gốc Frontend theo Khung Sư Phạm 5 Tầng:
   (1) Từ điển đầu bài → (2) Hình dung đời thường → (3) Lý thuyết từng ý nhỏ + Code → (4) Phỏng vấn & Bẫy → (5) Quiz.
   Thứ tự học từ gốc lên: cv-js → cv-ts → cv-ui-css.
   Chữ ¦ được đổi thành ` khi dựng bằng node scripts/build-ly-thuyet.js. */
'use strict';
const R = String.raw;

module.exports = [
  // ================================================================ 1. cv-js
  {
    id: 'cv-js',
    part: 'cv-fe',
    title: 'JavaScript cốt lõi: Closure, Event Loop, Promise/async-await, this, Spread & Debounce/Throttle',
    minutes: 30,
    hook: 'Bắt đầu Phần Frontend từ đúng gốc rễ JavaScript. Đọc bảng từ điển ở đầu bài để quen mặt mấy chữ hay bị hỏi xoáy như Hoisting, Closure, Microtask, Shallow Copy, Debounce, Throttle trước nha!',
    goals: [
      'Hiểu trước hết các chữ tiếng Anh: Hoisting, Temporal Dead Zone, Closure, Falsy, Microtask vs Macrotask, Shallow vs Deep Copy, Mutate, ESM vs CommonJS, Debounce vs Throttle',
      'Hình dung dễ hiểu thứ tự chạy của Event Loop (hàng chờ VIP vs hàng chờ thường) và sự khác nhau giữa Debounce với Throttle',
      'Trả lời mượt các câu hỏi kinh điển: var/let/const, == vs ===, this (kể cả arrow function), Promise.all/allSettled/race và hàm mảng',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu?'],
        rows: [
          ['**Hoisting & TDZ**', 'JS kéo khai báo lên đầu khối; ¦let/const¦ bị khóa trong vùng cấm (**TDZ**) trước dòng khai báo', 'Phân biệt ¦var¦ vs ¦let/const¦'],
          ['**Closure**', 'Hàm con **"nhớ mãi" biến của hàm cha** ngay cả khi hàm cha đã chạy xong', 'Middleware ¦protect(role)¦, React Hooks'],
          ['**Falsy**', 'Đúng **8 giá trị** bị coi là sai trong ¦if (...)¦: ¦false, 0, -0, 0n, "", null, undefined, NaN¦', 'Lỗi kiểm tra ¦if (count)¦ khi ¦count = 0¦'],
          ['**Microtask vs Macrotask**', '**Microtask** (¦Promise.then¦) là hàng chờ **VIP** chạy trước; **Macrotask** (¦setTimeout¦) là hàng chờ thường chạy sau', 'Câu hỏi đoán thứ tự ¦console.log¦'],
          ['**Shallow vs Deep Copy**', '**Sao nông** (¦{...obj}¦) chỉ chép vỏ ngoài, ruột lồng nhau vẫn dùng chung; **sao sâu** (¦structuredClone¦) tách độc lập hết', 'Cập nhật state an toàn trong React'],
          ['**Mutate**', 'Sửa thẳng trực tiếp lên mảng/object gốc (như ¦sort()¦, ¦splice()¦, ¦push()¦)', 'Cấm làm trực tiếp với state React'],
          ['**ESM vs CommonJS**', '**ESM** (¦import/export¦) dùng ở frontend Next.js; **CommonJS** (¦require/module.exports¦) dùng ở backend Node', 'Cả 2 dự án của bạn'],
          ['**Debounce vs Throttle**', '**Debounce** = đợi ngừng hẳn mới chạy (ô tìm kiếm); **Throttle** = chạy đều tối đa 1 lần mỗi nhịp (cuộn trang)', 'Giảm gọi API thừa ở giao diện'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Hàng chờ VIP (Event Loop) & Ô tìm kiếm (Debounce)',
        md: '- **Event Loop (Microtask vs Macrotask):** Tưởng tượng quầy thu ngân (**Call Stack**) chỉ phục vụ 1 người một lúc. Xong việc hiện tại, nhân viên **luôn quét sạch hết khách hàng VIP (`Promise.then` — Microtask)** trước, rồi mới gọi 1 người ở **hàng chờ thường (`setTimeout` — Macrotask)**!\n' +
          '- **Debounce vs Throttle:**\n' +
          '  - **Debounce** giống **thang máy chờ khách**: cứ có người mới bước vào là đồng hồ 3 giây lại đếm lại từ đầu; chỉ khi không ai vào thêm nữa (ngừng gõ 300ms) cửa mới đóng để gọi API tìm kiếm.\n' +
          '  - **Throttle** giống **xe buýt 15 phút chạy 1 chuyến**: dù bạn cuộn chuột điên cuồng 100 lần/giây thì cứ đúng mỗi 200ms mới chạy xử lý 1 lần.',
      },
      {
        type: 'table', title: '1. Các khái niệm JS nền hay bị hỏi phân biệt',
        head: ['Chủ đề', 'Bản chất ngắn gọn', 'Bẫy hay dính'],
        rows: [
          ['**¦var¦ / ¦let¦ / ¦const¦**', '¦var¦ phạm vi hàm, hoisted thành ¦undefined¦. ¦let/const¦ phạm vi khối ¦{}¦, truy cập trước khi khai báo bị lỗi ReferenceError (TDZ).', '¦const obj = { a: 1 }; obj.a = 2¦ vẫn chạy bình thường — ¦const¦ chỉ cấm gán lại biến, không khóa ruột object.'],
          ['**¦==¦ vs ¦===¦**', '¦===¦ so cả kiểu lẫn giá trị; ¦==¦ tự ép kiểu nên ¦0 == ""¦ thành ¦true¦. 7 kiểu nguyên thủy: string, number, bigint, boolean, undefined, null, symbol.', 'Mảng rỗng ¦[]¦ và object rỗng ¦{}¦ đều là **truthy** (đúng), KHÔNG phải falsy!'],
          ['**¦this¦**', 'Phụ thuộc **cách gọi**: ¦obj.fn()¦ → ¦obj¦; gọi trần (strict) → ¦undefined¦; ¦new Fn()¦ → object mới; ¦call/apply/bind¦ → gán rõ.', '**Arrow function không có ¦this¦ riêng** — nó lấy ¦this¦ từ phạm vi bao ngoài lúc khai báo.'],
          ['**Prototype & Class**', 'Object tìm thuộc tính không thấy thì leo ngược lên chuỗi ¦[[Prototype]]¦. ¦class¦ (¦extends¦, ¦super¦, ¦static¦, ¦#private¦) chỉ là vỏ gọn trên prototype.', 'JS kế thừa qua prototype chứ không giống class truyền thống của C++/Java.'],
          ['**ESM vs CommonJS**', 'ESM (¦import/export¦) phân tích tĩnh lúc build nên cắt bỏ code thừa (**tree-shaking**) được. CommonJS (¦require¦) nạp đồng bộ lúc chạy.', 'Backend CopyPro & Travel dùng CommonJS; Frontend Next.js dùng ESM.'],
        ],
      },
      {
        type: 'example', title: '2. Câu đoán thứ tự kinh điển: Event Loop & Promise', lang: 'js', run: false,
        code: R`console.log('1');
setTimeout(() => console.log('2'), 0);           // Macrotask (hàng thường)
Promise.resolve().then(() => console.log('3'));  // Microtask (hàng VIP)
console.log('4');

// Thứ tự in ra: 1 → 4 → 3 → 2
// 1. Chạy hết code đồng bộ trên Call Stack: in '1', '4'
// 2. Call Stack trống → chạy SẠCH hàng VIP Microtask: in '3'
// 3. Sau đó mới chạy hàng thường Macrotask: in '2'`,
        note: '**3 hàm ghép Promise:** ¦Promise.all¦ (chạy song song, 1 cái lỗi là hỏng hết), ¦Promise.allSettled¦ (đợi tất cả xong và trả kết quả/lỗi riêng từng cái), ¦Promise.race¦ (lấy kết quả của thằng về đích đầu tiên — dùng làm timeout). Lỗi ¦async/await¦ bắt bằng ¦try/catch/finally¦, chuỗi Promise bắt bằng ¦.catch()¦.',
      },
      {
        type: 'text', title: '3. Hàm Mảng (tạo mới vs sửa gốc) & Shallow vs Deep Copy',
        md: '- **Hàm tạo mảng mới (an toàn cho React):** ¦map¦ (biến đổi), ¦filter¦ (lọc), ¦reduce¦ (gộp về 1 giá trị), ¦slice¦ (cắt), ¦find¦ / ¦some¦ / ¦every¦.\n' +
          '- **Hàm sửa thẳng mảng gốc (mutate — cẩn thận!):** **¦sort()¦, ¦splice()¦, ¦push()¦**. Trong React luôn sao mảng ¦[...arr].sort((a, b) => a - b)¦ trước!\n' +
          '- **Destructuring & Spread:** ¦const { name = "Khách" } = user¦ tách gọn kèm giá trị mặc định. Nhưng ¦{ ...obj }¦ và ¦[...arr]¦ chỉ là **sao nông (shallow copy)** — object lồng bên trong vẫn trỏ chung 1 ô nhớ! Cần sao sâu hoàn toàn hãy dùng **¦structuredClone(obj)¦**.',
      },
      {
        type: 'say', title: 'Đi phỏng vấn: Giải thích Event Loop và Debounce vs Throttle?',
        en: 'JavaScript runs on a single thread with one call stack. Async callbacks wait in queues: Promise callbacks go to the microtask queue, and timers like setTimeout go to the task queue. Whenever the call stack is empty, the event loop drains all microtasks first before running the next task. For UI events, debounce waits until the user stops typing for a delay—ideal for search bars—while throttle runs at most once per fixed interval, which fits scroll or resize handlers.',
        vi: 'JavaScript chạy đơn luồng với một call stack. Callback bất đồng bộ chờ ở các hàng đợi: Promise vào hàng đợi microtask, còn setTimeout vào hàng đợi task. Mỗi khi call stack trống, event loop vét sạch microtask trước rồi mới chạy task tiếp theo. Với sự kiện UI, debounce đợi người dùng ngừng gõ một khoảng mới chạy—hợp ô tìm kiếm—còn throttle chạy tối đa 1 lần mỗi chu kỳ cố định, hợp sự kiện cuộn trang hay đổi kích thước.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Gọi ¦[10, 2, 1].sort()¦ không truyền hàm so sánh:** JS đổi thành chữ rồi xếp ABC → ra ¦[1, 10, 2]¦! Phải viết ¦arr.sort((a, b) => a - b)¦.\n' +
          '- **Tưởng ¦{ ...user }¦ là sao sâu:** Sửa ¦copy.profile.age¦ vẫn làm đổi ¦user.profile.age¦ gốc.',
      },
    ],
    quiz: [
      {
        q: 'Đoạn code `console.log("A"); setTimeout(() => console.log("B"), 0); Promise.resolve().then(() => console.log("C")); console.log("D");` in theo thứ tự nào?',
        options: ['A → B → C → D', 'A → D → B → C', 'A → D → C → B', 'C → A → D → B'],
        answer: 2,
        explain: 'Chạy đồng bộ A, D trước → vét hàng đợi Microtask (Promise C) → rồi mới chạy Macrotask (setTimeout B).',
      },
      {
        q: 'Khi người dùng gõ từ khóa vào ô tìm kiếm tour, kỹ thuật nào giúp chỉ gọi API 1 lần sau khi họ ngừng gõ 400ms?',
        options: ['Throttle', 'Debounce', 'Closure', 'Hoisting'],
        answer: 1,
        explain: 'Debounce reset lại đồng hồ mỗi lần có phím mới; chỉ chạy khi sự kiện im ắng đủ khoảng thời gian đặt trước.',
      },
      {
        q: 'Hai phương thức mảng nào sau đây SỬA TRỰC TIẾP mảng gốc (mutate) thay vì trả mảng mới?',
        options: ['map và filter', 'slice và concat', 'sort và splice', 'find và some'],
        answer: 2,
        explain: 'sort() và splice() thay đổi mảng gốc tại chỗ; trong React state cần sao mảng trước khi gọi chúng.',
      },
      {
        q: 'Vì sao dùng `{ ...obj }` đôi khi vẫn làm thay đổi dữ liệu trong `obj` gốc?',
        options: [
          'Vì toán tử spread chỉ sao chép nông (shallow copy), các object lồng bên trong vẫn dùng chung tham chiếu',
          'Vì spread không hoạt động với const',
          'Vì spread chỉ dùng được cho mảng',
          'Vì JavaScript luôn pass-by-value cho object',
        ],
        answer: 0,
        explain: 'Để sao sâu hoàn toàn các object lồng nhau, dùng structuredClone(obj).',
      },
      {
        q: 'Nếu cần chạy 5 Promise song song và muốn lấy đủ kết quả thành công lẫn lý do thất bại của TỪNG cái (không dừng ngang khi 1 cái lỗi), bạn dùng hàm nào?',
        options: ['Promise.all', 'Promise.allSettled', 'Promise.race', 'Promise.any'],
        answer: 1,
        explain: 'Promise.all sẽ reject ngay khi có 1 promise hỏng; Promise.allSettled chờ tất cả hoàn tất và trả mảng trạng thái fulfilled/rejected.',
      },
    ],
    cards: [
      'cvt-js-var-let-const', 'cvt-js-closure', 'cvt-js-this', 'cvt-js-equality-types', 'cvt-js-event-loop',
      'cvt-js-promise-async', 'cvt-js-array-methods', 'cvt-js-destructuring-spread', 'cvt-js-prototype-class',
      'cvt-js-modules', 'cvt-js-debounce-throttle', 'cvt-js-error-handling',
    ],
    sources: [
      'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Event_loop',
      'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Closures',
      'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise',
    ],
  },

  // ================================================================ 2. cv-ts
  {
    id: 'cv-ts',
    part: 'cv-fe',
    title: 'TypeScript thực chiến: Interface/Type, Union, any/unknown/never, Generics, Utility Types & React',
    minutes: 25,
    hook: 'Biết JS rồi thì thêm lớp áo giáp kiểu dữ liệu gọi là TypeScript (dùng ở CopyPro & AIPOWER). Đọc bảng từ điển đầu bài trước để mấy chữ Union, Narrowing, Generics, Utility Types trở nên siêu bình thường!',
    goals: [
      'Hiểu trước hết các chữ tiếng Anh: Static Type, Type Erasure, Union, Narrowing, any/unknown/never, Generics, Utility Types (Partial/Pick/Omit/Record), Optional Chaining (?.), Nullish Coalescing (??), as const',
      'Hình dung TypeScript như tờ kiểm tra hành lý trước khi lên máy bay (chỉ kiểm lúc biên dịch, tới nơi bỏ giấy đi)',
      'Biết áp dụng chính xác trong code CopyPro: authStore, axios interceptor, Query Key Factory và gõ kiểu React Props/Event',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu trong dự án?'],
        rows: [
          ['**Static Typing & Type Erasure**', 'Kiểm tra kiểu **lúc đang code/biên dịch**; khi ra file JS chạy thật thì **xóa sạch toàn bộ kiểu**', 'Biên dịch Next.js + TS'],
          ['**Union (`|`) & Narrowing**', 'Một biến có thể thuộc **1 trong vài kiểu** (vd `"user" | "admin"`); **Narrowing** = dùng ¦if / typeof¦ thu hẹp lại trước khi dùng', '¦AccountType¦ trong ¦authStore.ts¦'],
          ['**any / unknown / never**', '¦any¦ = tắt kiểm tra (nguy hiểm); ¦unknown¦ = chưa biết kiểu, **bắt phải kiểm trước khi dùng**; ¦never¦ = nhánh không bao giờ tới', 'Biến ¦error: unknown¦ trong ¦catch¦'],
          ['**Generics (`<T>`)**', 'Khuôn mẫu nhận **kiểu dữ liệu làm tham số** để viết 1 lần dùng cho đủ loại kiểu', '¦useForm<T>()¦, ¦create<AuthState>()¦, ¦usePagination<T>()¦'],
          ['**Utility Types**', 'Bộ công cụ biến đổi kiểu có sẵn: ¦Partial¦ (không bắt buộc hết), ¦Pick¦ (nhặt vài trường), ¦Omit¦ (bỏ vài trường), ¦Record¦ (bảng key→value)', 'Tạo DTO sửa hồ sơ, map nhãn role'],
          ['**`?.` & `??`**', '¦a?.b¦ đọc an toàn không crash; ¦a ?? b¦ chỉ lấy ¦b¦ khi ¦a¦ là ¦null/undefined¦ (giữ nguyên số ¦0¦ và ¦""¦!)', '¦axios.ts¦: ¦error.response?.status¦'],
          ['**`as const`**', 'Khóa cứng mảng/object thành giá trị chính xác chỉ đọc (readonly tuple)', '¦contentKeys.all = ["contents"] as const¦'],
          ['**Path alias (`@/...`)**', 'Tên viết tắt cho thư mục ¦src/¦ cấu hình trong ¦tsconfig.json¦ để khỏi viết ¦../../../¦', '¦import { api } from "@/lib/axios"¦'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Tờ danh sách kiểm đồ trước khi ra sân bay',
        md: 'Tưởng tượng bạn chuẩn bị vali đi du lịch:\n' +
          '- **TypeScript** giống **tờ danh sách kiểm đồ lúc xếp vali ở nhà (compile-time)**: nó báo ngay *"ê quên hộ chiếu (thiếu prop), nhầm ổ cắm (gán chuỗi vào số)!"*. Nhờ đó đỡ tốn công ra tới sân bay mới phát hiện lỗi.\n' +
          '- Nhưng khi lên máy bay (**runtime — chạy trong trình duyệt**), bạn vứt tờ danh sách đi (**Type Erasure**), trình duyệt chỉ chạy JavaScript thuần! Vì vậy TypeScript **không bảo vệ được dữ liệu lạ từ API gửi về lúc chạy** — đó vẫn là việc của Joi ở backend và các bước kiểm tra lúc chạy.',
      },
      {
        type: 'table', title: '1. Bốn cặp so sánh hay bị hỏi nhất trong TypeScript',
        head: ['Cặp so sánh', 'Khác nhau cốt lõi', 'Ví dụ trong CopyPro'],
        rows: [
          ['**¦type¦ vs ¦interface¦**', '¦interface¦ mô tả hình dạng object, mở rộng bằng ¦extends¦ và gộp khai báo được. ¦type¦ đặt tên được cho **mọi kiểu** (union, tuple, hàm), ghép bằng ¦&¦.', '¦type AccountType = "user" | "admin"¦ (chỉ ¦type¦ làm được); ¦interface AuthState { ... }¦'],
          ['**¦any¦ vs ¦unknown¦**', '¦any¦ tắt hẳn kiểm tra kiểu. ¦unknown¦ ép phải kiểm (¦typeof¦, ¦instanceof¦, ¦axios.isAxiosError¦) trước khi truy cập thuộc tính.', 'Bắt lỗi ¦catch (error: unknown)¦ an toàn'],
          ['**¦??¦ vs ¦||¦**', '¦??¦ chỉ nhảy sang giá trị dự phòng khi vế trái là **¦null¦ hoặc ¦undefined¦**. ¦||¦ coi cả ¦0¦, ¦""¦, ¦false¦ là sai nên dễ thay nhầm!', '¦process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api"¦'],
          ['**¦strict: true¦**', 'Bật đồng loạt luật chặt trong ¦tsconfig.json¦ (¦noImplicitAny¦, ¦strictNullChecks¦) để bắt lỗi từ lúc viết.', 'Cấu hình trong ¦frontend/tsconfig.json¦'],
        ],
      },
      {
        type: 'example', title: '2. Union Narrowing, Generics, Utility Types & React Typing trong CopyPro', lang: 'ts', run: false,
        code: R`// 1. Union & Narrowing
type AccountType = 'user' | 'admin';
function endpointOf(t: AccountType) {
  return t === 'admin' ? '/auth/admin/me' : '/auth/user/me';
}

// 2. Generics: viết 1 lần, dùng cho mọi kiểu mà vẫn giữ đủ gợi ý IDE
function usePagination<T>(items: T[], pageSize: number): { pageItems: T[] } { /* ... */ }
// Trong CopyPro: useForm<ResetFormData>(), create<AuthState>(), useState<User | null>(null)

// 3. Utility Types thực tế
interface User { id: string; name: string; email: string; role: 'customer' | 'admin'; }
type UpdateProfileDto = Partial<Pick<User, 'name' | 'email'>>; // chỉ cho sửa name/email (tùy chọn)
type PublicUser = Omit<User, 'role'>;                          // bỏ trường role
type RoleLabels = Record<User['role'], string>;                // map đủ mọi giá trị của role

// 4. Gõ kiểu chuẩn cho React (children & event)
function Providers({ children }: { children: React.ReactNode }) { /* ... */ }
const onChange = (e: React.ChangeEvent<HTMLInputElement>) => setKeyword(e.target.value);`,
      },
      {
        type: 'say', title: 'Đi phỏng vấn: any khác unknown thế nào, và bạn dùng Generics ở đâu trong CopyPro?',
        en: 'Using any disables type checking completely, so bugs slip through easily. unknown accepts any value too, but TypeScript requires narrowing it with typeof, instanceof, or a type guard before using it, which is much safer for catch errors and API responses. For generics, I use them across CopyPro—such as create<AuthState>() in Zustand, useForm<T>() in React Hook Form, and a reusable usePagination<T>() hook.',
        vi: 'Dùng any là tắt hẳn kiểm tra kiểu nên lỗi rất dễ lọt qua. unknown cũng nhận mọi giá trị nhưng TypeScript buộc mình thu hẹp kiểu bằng typeof, instanceof hay type guard trước khi dùng, an toàn hơn nhiều cho biến lỗi trong catch và dữ liệu API. Còn Generics em dùng nhiều trong CopyPro như create<AuthState>() của Zustand, useForm<T>() của React Hook Form và hook dùng lại usePagination<T>().',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Dùng ¦count || 10¦ khi ¦count = 0¦ là hợp lệ:** ¦0 || 10¦ sẽ ra ¦10¦ (sai!). Muốn giữ nguyên ¦0¦ và ¦""¦, phải dùng **¦count ?? 10¦**.\n' +
          '- **Nói "TypeScript bảo vệ API khỏi dữ liệu sai lúc chạy":** Sai — TS bị xóa sạch lúc chạy; kiểm tra runtime phải dùng Joi / schema validator.',
      },
    ],
    quiz: [
      {
        q: 'Vì sao trong khối `catch (error)` nên khai báo `error: unknown` thay vì `error: any`?',
        options: [
          'Vì unknown tự chuyển mọi lỗi thành chuỗi',
          'Vì unknown ép bạn phải thu hẹp kiểu (vd kiểm `error instanceof Error` hoặc `axios.isAxiosError`) trước khi truy cập thuộc tính, tránh crash runtime',
          'Vì any không chạy được trong khối catch',
          'Vì unknown giúp code chạy nhanh hơn trên V8',
        ],
        answer: 1,
        explain: 'any tắt kiểm tra kiểu nên gọi error.response.status có thể crash nếu error là chuỗi; unknown buộc kiểm tra an toàn trước.',
      },
      {
        q: 'Kết quả của `0 || 5` và `0 ?? 5` lần lượt là gì?',
        options: ['5 và 5', '0 và 0', '5 và 0', '0 và 5'],
        answer: 2,
        explain: '|| coi 0 là falsy nên lấy 5; ?? chỉ lấy vế phải khi vế trái là null hoặc undefined nên giữ nguyên 0.',
      },
      {
        q: 'Cho `interface User { id: string; name: string; password: string; }`. Muốn tạo kiểu chỉ chứa `id` và `name` (bỏ `password`), Utility Type nào đúng?',
        options: ['Partial<User>', 'Omit<User, "password"> (hoặc Pick<User, "id" | "name">)', 'Record<User, string>', 'Required<User>'],
        answer: 1,
        explain: 'Omit loại bỏ trường chỉ định; Pick giữ lại các trường chỉ định.',
      },
      {
        q: 'Trong React + TypeScript, kiểu chuẩn cho prop `children` nhận được cả JSX, chuỗi, số, mảng hay null là gì?',
        options: ['string', 'HTMLElement', 'React.ReactNode', 'JSX.IntrinsicElements'],
        answer: 2,
        explain: 'React.ReactNode bao phủ mọi thứ React có thể render được làm children.',
      },
      {
        q: 'Tác dụng của `as const` trong `const key = ["contents", "list"] as const` là gì?',
        options: [
          'Biến mảng thành kiểu tuple literal chỉ đọc `readonly ["contents", "list"]` thay vì `string[]`',
          'Chuyển mảng thành hằng số chỉ chạy lúc runtime',
          'Tự động đóng băng dữ liệu trong MongoDB',
          'Xóa kiểm tra kiểu của mảng đó',
        ],
        answer: 0,
        explain: 'as const giữ nguyên kiểu literal chính xác, rất hữu ích cho query key factory.',
      },
    ],
    cards: [
      'cvt-ts-why', 'cvt-ts-type-vs-interface', 'cvt-ts-union-narrowing', 'cvt-ts-any-unknown-never', 'cvt-ts-generics',
      'cvt-ts-utility-types', 'cvt-ts-optional-nullish', 'cvt-ts-as-const', 'cvt-ts-react-typing', 'cvt-ts-tsconfig',
    ],
    sources: [
      'https://www.typescriptlang.org/docs/handbook/2/narrowing.html',
      'https://www.typescriptlang.org/docs/handbook/utility-types.html',
      'https://www.typescriptlang.org/docs/handbook/2/generics.html',
    ],
  },

  // ================================================================ 3. cv-ui-css
  {
    id: 'cv-ui-css',
    part: 'cv-fe',
    title: 'HTML/CSS, Tailwind v4, shadcn/Radix, daisyUI & Thư viện UI trong 2 dự án',
    minutes: 25,
    hook: 'Trước khi vào React và Next.js, chốt gọn toàn bộ nền tảng giao diện mà cả Travel Booking (Tailwind v4 + daisyUI trên Pug) và CopyPro (Tailwind v4 + shadcn/Radix + cva + cn) đều dùng. Đọc bảng từ điển đầu bài trước cho dễ nhớ!',
    goals: [
      'Hiểu trước hết các thuật ngữ: Semantic HTML, Box Model (border-box), Flexbox vs Grid, Stacking Context (z-index), Mobile-first, Specificity, rem vs em, Utility-first, Radix UI, cva, cn()',
      'Hình dung đơn giản về Hộp quà (Box Model), Xếp 1 hàng (Flex) vs Kệ ô vuông (Grid) và cách cn() gỡ xung đột class Tailwind',
      'Phân biệt vì sao Travel Booking chọn daisyUI còn CopyPro chọn shadcn/ui + Radix UI, và kể được công dụng TinyMCE, Chart.js, react-markdown, xlsx',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu trong dự án?'],
        rows: [
          ['**Semantic HTML & A11y**', 'Dùng thẻ đúng nghĩa (¦header, nav, main, button, label¦) giúp Google (SEO) và người dùng bàn phím/trình đọc màn hình hiểu đúng', 'Mọi trang web chuẩn'],
          ['**Box Model (border-box)**', 'Mỗi phần tử là 1 chiếc hộp gồm ¦ruột + đệm (padding) + viền (border) + lề ngoài (margin)¦; ¦border-box¦ giữ đúng ¦width¦ tổng', 'Tailwind bật sẵn ¦border-box¦'],
          ['**Flexbox vs Grid**', '**Flexbox** xếp theo **1 chiều** (1 hàng hoặc 1 cột); **Grid** xếp **2 chiều** (nhiều hàng × nhiều cột)', 'Lưới thẻ tour / thanh điều hướng'],
          ['**Stacking Context (z-index)**', 'Lớp chồng trước/sau: ¦z-index¦ chỉ so kè với nhau **trong cùng 1 nhóm cha**, không nhảy xuyên nhóm khác được', 'Modal, dropdown hay bị che khuất'],
          ['**Specificity**', 'Độ mạnh của luật CSS khi nhiều luật đánh nhau: ¦!important¦ > ¦#id¦ > ¦.class¦ > thẻ ¦div¦', 'Giải quyết bằng ¦tailwind-merge¦'],
          ['**rem vs em**', '¦rem¦ tính theo cỡ chữ gốc ¦html¦ (ổn định); ¦em¦ tính theo thẻ cha (lồng nhiều cấp dễ phình to)', 'Cỡ chữ & khoảng cách responsive'],
          ['**Utility-first (Tailwind)**', 'Ghép các class nhỏ sẵn có (¦flex p-4 text-sm¦) ngay trên thẻ thay vì viết file CSS rời', 'Tailwind v4 ở cả 2 dự án'],
          ['**Radix UI / shadcn / cva / cn()**', 'Radix lo sẵn tương tác bàn phím/ARIA; shadcn copy source component vào dự án; ¦cva¦ khai báo biến thể; ¦cn()¦ ghép & lọc trùng class', 'Thư mục ¦components/ui¦ CopyPro'],
          ['**daisyUI**', 'Plugin thêm các class CSS có sẵn (¦btn¦, ¦card¦, ¦badge¦) không cần React JS', 'Giao diện Pug Travel Booking'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Chiếc hộp quà & Cách xếp kệ hàng',
        md: '- **Box Model (`border-box`):** Tưởng tượng bạn mua **chiếc hộp quà rộng 20 cm**. Mặc định (`content-box`), thêm lớp mút đệm (`padding`) và vỏ gỗ (`border`) thì hộp phình ra thành 25 cm — dễ bị tràn hàng! Bật **`box-sizing: border-box`** giống như ép mút đệm lùi vào trong để **bề ngoài hộp luôn giữ đúng 20 cm**.\n' +
          '- **Flexbox vs Grid:** Xếp mấy cái nút thẳng **1 hàng ngang** → dùng **Flexbox**. Xếp danh sách tour thành **cái tủ 3 cột × 4 hàng đều tăm tắp** → dùng **Grid**.\n' +
          '- **Hàm `cn()` = `twMerge(clsx(...))`:** Nếu nút mặc định có `p-2` (đệm nhỏ), lúc xài bạn truyền thêm `p-4` (đệm lớn). Ghép chuỗi bình thường sẽ ra `"p-2 p-4"` (2 luật đánh nhau!). `tailwind-merge` thông minh tự xóa `p-2`, chỉ giữ lại `p-4`!',
      },
      {
        type: 'table', title: '1. Nền tảng HTML & CSS hay bị hỏi',
        head: ['Chủ đề', 'Ý cốt lõi cần nhớ'],
        rows: [
          ['**Position**', '¦static¦ mặc định · ¦relative¦ làm mốc cho con · ¦absolute¦ bám theo cha gần nhất có position · ¦fixed¦ dính khung màn hình · ¦sticky¦ dính khi cuộn tới ngưỡng.'],
          ['**Responsive (Mobile-first)**', 'Viết giao diện cho **điện thoại trước**, rồi thêm ¦sm:¦, ¦md:¦, ¦lg:¦ (¦min-width¦) mở rộng lên máy tính. Nhớ có thẻ ¦meta viewport¦.'],
          ['**Đơn vị**', '¦px¦ cố định · ¦rem¦ theo gốc ¦html¦ (nên dùng cho font/padding để tôn trọng cỡ chữ người dùng) · ¦%¦ theo cha · ¦vh/vw¦ theo khung nhìn.'],
          ['**Semantic HTML**', 'Nút bấm phải dùng ¦<button>¦ (không dùng ¦<div onClick>¦ để bấm Enter/Tab vẫn chạy), ảnh phải có ¦alt¦, ô nhập phải có ¦<label>¦.'],
        ],
      },
      {
        type: 'text', title: '2. Tailwind CSS v4 & Variants trong 2 dự án',
        md: '- **Variants (tiền tố):** màn hình (¦md:grid-cols-3¦), trạng thái (¦hover:shadow-lg¦, ¦focus:¦, ¦disabled:¦), chế độ tối (¦dark:¦).\n' +
          '- **Điểm mới của Tailwind v4:** cấu hình thẳng trong file CSS bằng ¦@import "tailwindcss";¦ và ¦@theme { ... }¦ thay cho ¦tailwind.config.js¦ cũ.\n' +
          '  - **CopyPro:** chạy qua plugin ¦@tailwindcss/postcss¦ trong ¦postcss.config.mjs¦ cùng Next.js.\n' +
          '  - **Travel Booking:** build CSS cho view Pug bằng ¦@tailwindcss/cli¦ kèm plugin **daisyUI 5**.',
      },
      {
        type: 'compare', title: '3. daisyUI (Travel Booking) vs shadcn/Radix + cn() (CopyPro)',
        leftLabel: 'Travel Booking · daisyUI 5 (Pug SSR)',
        rightLabel: 'CopyPro · shadcn/ui + Radix + cva + cn()',
        left: R`// Class CSS thuần, dựng UI siêu nhanh
// trên trang Pug không có React:
button.btn.btn-primary Đặt tour
div.card.shadow-md
  span.badge.badge-success Còn chỗ`,
        right: R`// Radix lo sẵn keyboard/ARIA; cva tạo biến thể;
// cn() ghép class và tự gỡ xung đột Tailwind:
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs)); // cn('p-2', 'p-4') → 'p-4'
}`,
      },
      {
        type: 'table', title: '4. Thư viện UI phụ trong CopyPro (lỡ bị nhìn package.json hỏi tới)',
        head: ['Thư viện', 'Dùng làm gì trong CopyPro?'],
        rows: [
          ['**¦@tinymce/tinymce-react¦**', 'Trình soạn thảo văn bản giàu định dạng để người dùng chỉnh bài viết AI sinh ra'],
          ['**¦chart.js¦ + ¦react-chartjs-2¦**', 'Vẽ biểu đồ thống kê doanh thu và lượt dùng token ở Dashboard Admin'],
          ['**¦react-markdown¦**', 'Hiển thị bài viết Markdown AI trả về an toàn (không dùng ¦dangerouslySetInnerHTML¦)'],
          ['**¦react-hot-toast¦**', 'Hiện thông báo nổi góc màn hình (toast) khi lưu bài, hết quota, đăng nhập'],
          ['**¦xlsx¦**', 'Đọc file Excel (¦.xlsx¦) nhập tập ví dụ huấn luyện ở trang Fine-tuning Studio'],
          ['**¦lucide-react¦**', 'Bộ icon SVG gọn nhẹ'],
        ],
      },
      {
        type: 'say', title: 'Đi phỏng vấn: Hàm cn() dùng làm gì? Sao CopyPro dùng shadcn còn Travel Booking dùng daisyUI?',
        en: 'In CopyPro, cn() combines clsx for conditional classes with tailwind-merge to resolve conflicting Tailwind utilities—so passing p-4 cleanly overrides a default p-2. I chose shadcn/ui on top of Radix UI for CopyPro because it gives accessible React components like dialogs and dropdowns with full control over the source code. For Travel Booking, since pages are server-rendered with Pug, daisyUI gives ready-made CSS component classes without needing a React runtime.',
        vi: 'Trong CopyPro, hàm cn() kết hợp clsx để ghép class có điều kiện với tailwind-merge để xử lý xung đột class Tailwind—truyền p-4 vào sẽ ghi đè gọn p-2 mặc định. Em chọn shadcn/ui trên nền Radix UI cho CopyPro vì có sẵn dialog, dropdown chuẩn accessibility cho React và toàn quyền sửa code component. Còn Travel Booking render bằng Pug nên daisyUI cho sẵn class CSS mà không cần chạy React.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Đặt ¦z-index: 9999¦ nhưng vẫn bị che:** Nhớ giải thích **stacking context** (thẻ cha có ¦transform¦ hay ¦opacity < 1¦ tạo lớp riêng giam con bên trong).\n' +
          '- **Nói "shadcn/ui là gói npm cài vào ¦node_modules¦":** Thực ra shadcn copy thẳng mã nguồn component vào ¦components/ui¦ của mình (dựa trên các gói Radix UI trong ¦node_modules¦).',
      },
    ],
    quiz: [
      {
        q: 'Hàm `cn("px-2 py-1", isLarge && "px-6")` dùng `twMerge(clsx(...))` giải quyết vấn đề gì?',
        options: [
          'Tự động dịch chữ tiếng Anh sang tiếng Việt',
          'Ghép class có điều kiện (clsx) và tự loại bỏ class Tailwind bị xung đột (px-6 ghi đè px-2 nhờ tailwind-merge)',
          'Nén ảnh trước khi upload lên Cloudinary',
          'Tạo biến thể dark mode tự động',
        ],
        answer: 1,
        explain: 'Nếu không có tailwind-merge, chuỗi "px-2 px-6" giữ cả 2 class nên dễ bị ghi đè sai thứ tự.',
      },
      {
        q: 'Đặt `box-sizing: border-box` cho một phần tử có `width: 200px`, `padding: 20px`, `border: 5px`. Tổng bề rộng hiển thị thực tế của hộp là bao nhiêu?',
        options: ['200px', '240px', '250px', '150px'],
        answer: 0,
        explain: 'Với border-box, width đã bao gồm cả content, padding và border nên tổng bề rộng giữ đúng 200px.',
      },
      {
        q: 'Vì sao dùng đơn vị `rem` cho cỡ chữ thường tốt hơn `em`?',
        options: [
          'Vì rem luôn cố định bằng 16px không đổi được',
          'Vì rem luôn tính theo cỡ chữ của thẻ gốc `html` nên nhất quán, không bị cộng dồn nhân lên khi lồng nhiều thẻ như `em`',
          'Vì trình duyệt cũ không hiểu px',
          'Vì Flexbox bắt buộc dùng rem',
        ],
        answer: 1,
        explain: 'em tính theo phần tử cha trực tiếp nên lồng nhiều cấp dễ phình/teo chữ; rem luôn bám thẻ gốc html.',
      },
      {
        q: 'Tại sao CopyPro dùng `react-markdown` để hiển thị văn bản AI sinh ra thay vì gán thẳng HTML bằng `dangerouslySetInnerHTML`?',
        options: [
          'Vì react-markdown render an toàn hơn, tránh nguy cơ XSS từ nội dung AI trả về',
          'Vì React không hỗ trợ dangerouslySetInnerHTML',
          'Vì AI chỉ trả về file PDF',
          'Để chạy được trên Travel Booking Pug',
        ],
        answer: 0,
        explain: 'Đầu ra AI luôn là dữ liệu chưa tin cậy; react-markdown chuyển Markdown thành phần tử React an toàn không chạy script.',
      },
      {
        q: 'Sự khác biệt chính giữa Flexbox và CSS Grid là gì?',
        options: [
          'Flexbox chỉ chạy trên điện thoại, Grid chỉ chạy trên máy tính',
          'Flexbox bố trí theo 1 chiều (hàng hoặc cột); Grid bố trí đồng thời theo 2 chiều (cả hàng và cột)',
          'Grid không hỗ trợ thuộc tính gap',
          'Flexbox không căn giữa theo chiều dọc được',
        ],
        answer: 1,
        explain: 'Grid mạnh cho bố cục lưới 2 chiều, Flexbox lý tưởng cho thanh ngang/cột dọc 1 chiều.',
      },
    ],
    cards: [
      'cvt-web-semantic', 'cvt-web-box-model', 'cvt-web-flex-grid', 'cvt-web-position',
      'cvt-web-responsive', 'cvt-web-specificity', 'cvt-web-units',
      'cvt-tw-utility-first', 'cvt-tw-variants', 'cvt-tw-v4-setup', 'cvt-tw-daisyui', 'cvt-tw-shadcn-cn', 'cvt-tw-other-libs',
    ],
    sources: [
      'https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout',
      'https://tailwindcss.com/docs/styling-with-utility-classes',
      'https://ui.shadcn.com/docs',
      'https://www.radix-ui.com/primitives',
      'https://daisyui.com/docs/intro/',
    ],
  },
];
