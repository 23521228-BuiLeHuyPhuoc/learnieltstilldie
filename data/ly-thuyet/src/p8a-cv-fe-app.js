/* Phần 8 (Chặng 3 · nhóm Framework & Thư viện CopyPro) · 4 bài theo Khung Sư Phạm 5 Tầng:
   (1) Từ điển đầu bài → (2) Hình dung đời thường & Sơ đồ → (3) Lý thuyết từng ý nhỏ + Code → (4) Phỏng vấn & Bẫy → (5) Quiz.
   Thứ tự học từ gốc lên: cv-react → cv-nextjs → cv-axios-rhf → cv-tq-zustand.
   Chữ ¦ được đổi thành ` khi dựng bằng node scripts/build-ly-thuyet.js. */
'use strict';
const R = String.raw;
const box = (x, y, w, h, title, lines, opt) => Object.assign({ x, y, w, h, title, lines }, opt || {});
const grp = (x, y, w, h, tone) => ({ x, y, w, h, tone });
const ar = (pts, opt) => Object.assign({ pts }, opt || {});
const lbl = (x, y, t, anchor) => (anchor ? { x, y, t, anchor } : { x, y, t });
const hd = (x, y, t, anchor) => Object.assign(lbl(x, y, t, anchor), { bold: true });

module.exports = [
  // ================================================================ 4. cv-react
  {
    id: 'cv-react',
    part: 'cv-fe',
    title: 'React cốt lõi: State/Props, Hooks (useState, useEffect, useRef), Keys, Re-render & Memo',
    minutes: 30,
    hook: 'Đã chắc JS, TS và CSS rồi thì bước vào React rất nhẹ nhàng! Đọc bảng từ điển đầu bài để nắm rõ mấy chữ hay gặp (Props, State, Virtual DOM, Reconciliation, Batching, Cleanup, Controlled/Uncontrolled, Memo) trước khi vào chi tiết.',
    goals: [
      'Hiểu trước hết các chữ tiếng Anh: JSX, Props, State, Lifting State Up, Batching, Immutability, Reconciliation, Virtual DOM, Cleanup, StrictMode, Controlled/Uncontrolled, Prop Drilling',
      'Hình dung dễ hiểu cơ chế bản vẽ nháp (Virtual DOM) và vì sao không được bỏ Hook vào trong câu lệnh if',
      'Dùng đúng useState, useEffect, useRef, key danh sách, Context API, Custom Hooks và React.memo / useMemo / useCallback',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu trong dự án?'],
        rows: [
          ['**Component & JSX**', 'Khối giao diện viết bằng hàm JS, trả về thẻ giống HTML (JSX)', 'Mọi màn hình của CopyPro'],
          ['**Props vs State**', '**Props** = đồ cha đưa xuống (chỉ đọc); **State** = trí nhớ riêng của component tự đổi theo thời gian', 'Truyền dữ liệu từ cha xuống con'],
          ['**Lifting State Up**', '2 anh em cần xài chung dữ liệu → đưa state lên **cha chung gần nhất** rồi truyền xuống', 'Luồng dữ liệu 1 chiều của React'],
          ['**Virtual DOM & Reconciliation**', 'React vẽ **bản nháp trong RAM** rồi so sánh với bản cũ, chỉ sửa đúng chỗ khác trên màn hình thật (**Commit**)', 'Cách React cập nhật giao diện nhanh'],
          ['**Batching & Immutability**', 'React gom nhiều lệnh ¦setState¦ thành 1 lần vẽ; **Immutability** = tạo object/mảng mới thay vì sửa thẳng bản cũ', '¦setItems(prev => [...prev, x])¦'],
          ['**useEffect & Cleanup**', 'Đồng bộ với bên ngoài (timer, sự kiện, API); **Cleanup** = hàm dọn dẹp chạy trước khi lặp lại hoặc rời trang', '¦useEffect¦ + ¦clearInterval¦'],
          ['**Controlled vs Uncontrolled**', '**Controlled** = React giữ chữ input bằng ¦useState¦ (gõ là re-render); **Uncontrolled** = DOM tự giữ, đọc qua ¦ref¦', 'React Hook Form dùng uncontrolled'],
          ['**useRef**', 'Cái hộp ¦{ current }¦ giữ giá trị qua các lần render mà **đổi nó KHÔNG gây render lại**', 'Focus input, lưu ID timer'],
          ['**React.memo / useMemo / useCallback**', 'Bộ 3 "ghi nhớ": nhớ component con / nhớ kết quả tính nặng / nhớ tham chiếu hàm để tránh vẽ lại thừa', 'Tối ưu khi đo thấy màn hình lag'],
          ['**Context & Custom Hook**', '**Context** truyền thẳng xuyên nhiều tầng tránh chuyền tay; **Custom Hook** (¦use...¦) gom logic lặp lại', '¦AuthContext¦, ¦useContents¦, ¦usePagination¦'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Bản vẽ nháp trước khi đập tường & Xếp hàng đánh số',
        md: '- **Render → Reconciliation → Commit:** Sửa nhà trực tiếp đập tường thật (DOM thật) rất chậm. Nên mỗi khi state đổi, React vẽ nhanh **bản thiết kế nháp (Virtual DOM)**, soi với bản cũ thấy *"à chỉ đổi mỗi con số 5 thành số 6"*, rồi ra đập sửa đúng 1 chỗ đó (**Commit**).\n' +
          '- **Vì sao có Rules of Hooks (cấm đặt ¦useState¦ trong ¦if¦)?** Tưởng tượng React quản lý state của bạn bằng **1 dãy tủ đánh số 1, 2, 3** không ghi tên: tủ 1 là `name`, tủ 2 là `email`, tủ 3 là `isLoading`. Nếu bạn bỏ tủ 2 vào câu lệnh `if`, hôm nay `if` sai thì `isLoading` tụt lên mở nhầm tủ 2 của `email` → loạn hết state!',
      },
      {
        type: 'compare', title: '1. useState: Luôn tạo bản mới (Immutability) & Dùng hàm cập nhật',
        leftLabel: 'SAI: sửa thẳng & gọi set liên tiếp bị trùng',
        rightLabel: 'ĐÚNG: tạo bản mới & dùng updater function',
        left: R`// 1. Sai: push trực tiếp giữ nguyên địa chỉ mảng → React không vẽ lại!
items.push(newItem);
setItems(items);

// 2. Sai: React gom batch, cả 2 dòng cùng đọc count cũ!
setCount(count + 1);
setCount(count + 1); // chỉ tăng 1 thay vì 2!`,
        right: R`// 1. Đúng: tạo mảng mới để React thấy thay đổi
setItems(prev => [...prev, newItem]);

// 2. Đúng: dùng hàm cập nhật khi giá trị mới phụ thuộc giá trị cũ
setCount(c => c + 1);
setCount(c => c + 1); // tăng đủ 2!`,
      },
      {
        type: 'text', title: '2. useEffect, StrictMode, useRef & Key trong danh sách',
        md: '- **¦useEffect(fn, deps)¦:** mảng ¦deps¦ quyết định khi nào chạy lại (¦[]¦ = chạy 1 lần lúc mở; không truyền = chạy sau mọi lần render). Luôn viết hàm **cleanup** (¦return () => ...¦) để hủy timer hoặc ¦removeEventListener¦. Lúc dev có **¦<StrictMode>¦**, React cố tình chạy *mount → cleanup → mount lần 2* để lộ ngay chỗ quên dọn cleanup!\n' +
          '- **¦useRef¦:** giữ giá trị (ID timer) hoặc trỏ trực tiếp vào thẻ DOM (focus input) mà **không gây re-render**.\n' +
          '- **¦key¦ trong danh sách:** phải dùng **ID duy nhất ổn định** từ DB (như ¦item._id¦). Dùng ¦index¦ làm ¦key¦ khi danh sách có xóa ở giữa hay sắp xếp sẽ làm React gán nhầm chữ đang gõ dở từ dòng này sang dòng kia!',
      },
      {
        type: 'table', title: '3. Re-render & Bộ 3 tối ưu (memo / useMemo / useCallback), Context & Custom Hooks',
        head: ['Khái niệm', 'Làm gì?', 'Khi nào dùng?'],
        rows: [
          ['**Re-render xảy ra khi**', 'State của nó đổi, **component cha render lại**, hoặc Context nó dùng đổi.', 'Đừng sợ mọi lần re-render — chỉ tối ưu khi đo thấy chậm thật.'],
          ['**¦React.memo¦**', 'Bọc component con để bỏ qua re-render nếu ¦props¦ không đổi.', 'Component con nặng (bảng lớn, biểu đồ).'],
          ['**¦useMemo¦ / ¦useCallback¦**', '¦useMemo¦ nhớ **kết quả tính nặng**; ¦useCallback¦ nhớ **tham chiếu hàm**.', 'Dùng ¦useCallback¦ khi truyền hàm xuống con đã bọc ¦React.memo¦.'],
          ['**Context API**', 'Truyền dữ liệu xuống sâu không cần chuyền props qua từng tầng (tránh *prop drilling*).', 'CopyPro dùng ¦AuthContext¦ bọc Zustand để gọi ¦hydrate()¦ lúc mở app.'],
          ['**Custom Hooks**', 'Hàm tên ¦use...¦ gom logic lặp lại để nhiều màn hình dùng chung.', 'CopyPro có ¦useContents¦, ¦useGenerateContent¦, ¦usePagination<T>¦.'],
        ],
      },
      {
        type: 'say', title: 'Đi phỏng vấn: Khi nào component React re-render và bạn tránh re-render thừa thế nào?',
        en: 'A React component re-renders when its own state changes, when its parent re-renders, or when a Context it consumes changes. To avoid unnecessary work, I keep state close to where it is used, use React Hook Form with uncontrolled inputs for large forms, and use Zustand selectors instead of subscribing to the whole store. When profiling shows an expensive child component or calculation, I apply React.memo together with useMemo or useCallback.',
        vi: 'Component React re-render khi state của nó đổi, khi component cha re-render, hoặc khi Context nó dùng thay đổi. Để tránh render thừa, em đặt state sát nơi dùng, dùng React Hook Form (uncontrolled) cho form nhiều ô, và dùng selector của Zustand thay vì lắng nghe cả store. Khi đo thấy component con hay phép tính nào nặng thật thì mới dùng React.memo kết hợp useMemo/useCallback.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Bọc ¦useMemo¦ / ¦useCallback¦ bừa bãi ở mọi nơi:** Bản thân việc lưu và so ¦deps¦ cũng tốn công; chỉ dùng khi cần giữ tham chiếu cho ¦React.memo¦/¦useEffect¦ hoặc phép tính nặng thật.\n' +
          '- **Quên giải thích Rules of Hooks:** Nhớ ví dụ **dãy tủ đánh số 1, 2, 3** — gọi hook trong ¦if¦ làm lệch thứ tự tủ giữa hai lần render.',
      },
    ],
    quiz: [
      {
        q: 'Vì sao KHÔNG được đặt `useState` hay `useEffect` bên trong câu lệnh `if` hoặc vòng lặp `for`?',
        options: [
          'Vì JavaScript cấm gọi hàm trong câu lệnh if',
          'Vì React dựa vào thứ tự gọi hook cố định giữa các lần render để ánh xạ đúng state với từng hook',
          'Vì làm vậy sẽ khiến React gọi API 2 lần',
          'Vì TypeScript không biên dịch được',
        ],
        answer: 1,
        explain: 'React lưu các hook của một component theo thứ tự tuần tự; nếu số lượng hoặc thứ tự đổi giữa 2 lần render thì state bị gắn lệch.',
      },
      {
        q: 'Bạn có một danh sách các mục có thể xóa ở giữa và sắp xếp lại thứ tự, mỗi mục chứa một ô `<input>`. Dùng `index` làm `key` gây ra lỗi gì?',
        options: [
          'Không lỗi gì cả',
          'React nhận nhầm phần tử cũ theo vị trí index, khiến giá trị gõ dở trong input bị nhảy sang mục khác',
          'Mảng không render được phần tử đầu tiên',
          'Trình duyệt báo lỗi cú pháp JSX',
        ],
        answer: 1,
        explain: 'Key phải là ID ổn định gắn với dữ liệu (item.id) chứ không phải vị trí index vốn thay đổi khi thêm/xóa/sort.',
      },
      {
        q: 'Trong chế độ phát triển có `<React.StrictMode>`, vì sao `useEffect(..., [])` lại chạy hai lần?',
        options: [
          'Do lỗi của React 18',
          'React cố tình mount → cleanup → mount lại lần 2 để giúp lập trình viên phát hiện sớm lỗi quên viết hàm cleanup (rò rỉ timer/listener)',
          'Vì trình duyệt tải lại trang 2 lần',
          'Để gọi API nhanh gấp đôi',
        ],
        answer: 1,
        explain: 'Hành vi này chỉ chạy ở môi trường dev nhằm phát hiện sớm các effect thiếu cleanup sạch sẽ.',
      },
      {
        q: 'Muốn lưu ID của `setInterval` xuyên suốt các lần render mà KHÔNG muốn việc gán ID đó kích thích component render lại, bạn dùng hook nào?',
        options: ['useState', 'useRef', 'useMemo', 'useContext'],
        answer: 1,
        explain: 'Thay đổi ref.current giữ nguyên giá trị giữa các lần render và không bao giờ gây re-render.',
      },
      {
        q: 'Khi nào cần dùng `useCallback` kết hợp với `React.memo`?',
        options: [
          'Khi truyền một hàm callback từ cha xuống con đã bọc React.memo, để hàm không bị tạo tham chiếu mới mỗi lần cha re-render',
          'Để thay thế hoàn toàn useState',
          'Để gọi API trong component con',
          'Để hủy bỏ Virtual DOM',
        ],
        answer: 0,
        explain: 'Mỗi lần cha render lại sẽ tạo hàm mới (khác tham chiếu); nếu không bọc useCallback thì React.memo luôn thấy props đổi.',
      },
    ],
    cards: [
      'cvt-react-components-jsx', 'cvt-react-state-props', 'cvt-react-usestate', 'cvt-react-useeffect',
      'cvt-react-keys', 'cvt-react-rerender-memo', 'cvt-react-controlled-forms', 'cvt-react-context',
      'cvt-react-useref', 'cvt-react-custom-hooks', 'cvt-react-rules-of-hooks', 'cvt-react-render-commit',
    ],
    sources: [
      'https://react.dev/learn/render-and-commit',
      'https://react.dev/learn/synchronizing-with-effects',
      'https://react.dev/reference/rules/rules-of-hooks',
    ],
  },

  // ================================================================ 5. cv-nextjs
  {
    id: 'cv-nextjs',
    part: 'cv-fe',
    title: 'Next.js 14 (App Router): Server vs Client Components, SSR/SSG/ISR, Layout, Env & Migration',
    minutes: 30,
    hook: 'React là bộ linh kiện, còn Next.js 14 là khung xe lắp sẵn cho frontend CopyPro. Đọc bảng từ điển đầu bài trước để mấy chữ App Router, Server Component, SSG, ISR, Hydration, CLS thành chuyện nhỏ nha!',
    goals: [
      'Hiểu trước hết các chữ tiếng Anh: App Router, Server vs Client Component ("use client"), Hydration, SSG / ISR / SSR / CSR, Prefetch, NEXT_PUBLIC_, CLS, Adapter Migration',
      'Hình dung dễ hiểu sự khác nhau giữa "bếp nấu sẵn" (Server Component) và "trộn tại bàn" (Client Component)',
      'Nắm cách tổ chức app/layout.tsx + app/providers.tsx, điều hướng next/navigation và cách CopyPro di cư dần từ React Router',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu trong CopyPro?'],
        rows: [
          ['**App Router (`app/`)**', 'Cách chia trang theo thư mục: mỗi thư mục trong ¦app/¦ là 1 đường dẫn URL', '¦app/generate¦, ¦app/blog/[slug]¦, ¦app/admin¦'],
          ['**Server Component**', 'Component **mặc định**, chỉ chạy ở server và không gửi JS xuống trình duyệt (không dùng được ¦useState/onClick¦)', '¦app/layout.tsx¦ xuất ¦metadata¦ SEO'],
          ['**Client Component (`"use client"`)**', 'Component có gắn tương tác (¦useState¦, ¦useEffect¦, ¦onClick¦, React Query, ¦localStorage¦)', '¦app/providers.tsx¦ & các màn hình tương tác'],
          ['**Hydration**', 'Quá trình trình duyệt gắn lại sự kiện JS lên khung HTML mà server gửi xuống', 'Xảy ra với mọi Client Component'],
          ['**SSG / ISR / SSR / CSR**', '**SSG** dựng 1 lần lúc build · **ISR** tự dựng lại định kỳ · **SSR** dựng mỗi lượt mở · **CSR** trình duyệt tự tải dữ liệu', 'Blog hợp SSG/ISR; Dashboard CopyPro dùng CSR'],
          ['**Prefetch (`<Link>`)**', 'Tải ngầm trang đích trước khi bạn bấm vào để chuyển trang mượt tức thì', 'Các link điều hướng CopyPro'],
          ['**`NEXT_PUBLIC_`**', 'Tiền tố đánh dấu biến môi trường **công khai** được nhúng vào JS gửi cho trình duyệt (CẤM dùng cho API key bí mật!)', '¦NEXT_PUBLIC_API_BASE_URL¦'],
          ['**CLS (Layout Shift)**', 'Lỗi trang web đang đọc bị nhảy giật xuống khi ảnh tải chậm xong (¦next/image¦ chống lỗi này)', 'Hiển thị ảnh trên landing/blog'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Món bếp nấu sẵn (Server) vs Món tự trộn tại bàn (Client)',
        md: '- **Server Component (Mặc định):** Giống **phở bếp nấu sẵn** bưng ra bàn — khách ăn ngay, bàn nhẹ tênh không cần mang theo bếp gas hay nồi niêu (**không gửi JS nặng xuống trình duyệt**), rất nhanh và Google đọc SEO cực thích!\n' +
          '- **Client Component (`"use client"`):** Giống **nồi lẩu tự nhúng tại bàn** — cần có nút bấm vặn lửa, gõ chữ, lưu trạng thái (**¦useState¦, ¦onClick¦, TanStack Query, React Hook Form**). Vì CopyPro là ứng dụng làm việc tương tác nặng, nên các màn hình thao tác dùng `"use client"`, còn khung gốc ¦app/layout.tsx¦ vẫn giữ là Server Component để lo SEO Metadata!\n' +
          '- **Bí quyết tách ¦providers.tsx¦:** gom mọi Context Provider (¦QueryClientProvider¦, ¦AuthProvider¦, ¦Toaster¦) sang file ¦app/providers.tsx¦ có ¦"use client"¦, rồi nhúng vào ¦app/layout.tsx¦.',
      },
      {
        type: 'text', title: '1. Quy ước thư mục App Router & Điều hướng (next/navigation)',
        md: '- Trong ¦app/¦: ¦page.tsx¦ (trang thật), ¦layout.tsx¦ (khung chung giữ nguyên khi đổi trang), ¦loading.tsx¦ (màn hình chờ), ¦error.tsx¦ (bắt lỗi nhánh đó), ¦[slug]¦ (tham số động như ¦app/blog/[slug]/page.tsx¦).\n' +
          '- Điều hướng dùng ¦<Link>¦ và các hook ¦useRouter¦, ¦usePathname¦, ¦useSearchParams¦ import từ **¦next/navigation¦** (đừng nhầm với ¦next/router¦ của bản cũ!).\n' +
          '- Chuyển hướng cố định đặt trong ¦next.config¦: CopyPro redirect ¦/generator → /generate¦ và ¦/history → /contents¦.\n' +
          '- **Di cư dần từ React Router (điểm cộng phỏng vấn):** thay vì đập bỏ viết lại hết, ¦next.config¦ đặt alias ¦"react-router-dom"¦ trỏ tới lớp tương thích ¦src/lib/next-router-compat.tsx¦ bọc quanh router Next.js để chuyển dần từng trang mà app không bị đứt gãy.',
      },
      {
        type: 'table', title: '2. Khi nào chọn SSG, ISR, SSR hay CSR?',
        head: ['Chế độ', 'Dựng HTML lúc nào?', 'Hợp loại trang nào?'],
        rows: [
          ['**SSG**', '1 lần lúc **build**', 'Trang giới thiệu, tài liệu ít đổi — tải nhanh nhất, SEO tối đa'],
          ['**ISR**', 'Lúc build + tự dựng lại ngầm sau mỗi khoảng thời gian', 'Trang blog, tin tức cập nhật theo giờ/ngày'],
          ['**SSR**', 'Dựng lại ở **mỗi request**', 'Trang cần SEO và dữ liệu thay đổi từng giây'],
          ['**CSR**', 'Trình duyệt tải khung rồi gọi API (TanStack Query)', 'Trang cá nhân, dashboard, Generate/Admin sau đăng nhập (CopyPro đang dùng)'],
        ],
        note: '**Tối ưu ảnh & SEO:** ¦next/image¦ tự đổi cỡ ảnh theo màn hình, lazy-load và giữ sẵn khung chống giật (CLS). Xuất ¦export const metadata¦ hoặc ¦generateMetadata¦ ở Server Component để đặt ¦title, description, Open Graph¦.',
      },
      {
        type: 'example', title: '3. Tách Providers ("use client") khỏi Root Layout (Server Component)', lang: 'tsx', run: false,
        code: R`// app/providers.tsx — Client Component gom mọi Context Provider
'use client';
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MaintenanceGate>{children}</MaintenanceGate>
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}

// app/layout.tsx — giữ là Server Component để xuất Metadata SEO!
export const metadata = { title: 'CopyPro · AI Copywriting Platform' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="vi"><body><Providers>{children}</Providers></body></html>;
}`,
      },
      {
        type: 'say', title: 'Đi phỏng vấn: CopyPro có API riêng ở Express và nhiều trang "use client", vậy dùng Next.js để làm gì?',
        en: 'Next.js gives me file-based routing with the App Router, shared layouts separating customer and admin areas, built-in redirects, image optimization, and SEO metadata for public pages like the landing page and blog. Interactive workspace pages use "use client" because they rely on TanStack Query, React Hook Form, and browser state while talking to my separate Express backend—which keeps AI keys, payment webhooks, and Python fine-tuning scripts cleanly on the API server.',
        vi: 'Next.js cho em định tuyến theo thư mục bằng App Router, layout dùng chung tách khu khách với khu admin, redirect cấu hình sẵn, tối ưu ảnh và SEO metadata cho các trang công khai như landing page và blog. Các trang thao tác dùng "use client" vì cần TanStack Query, React Hook Form và gọi sang backend Express riêng—cách tách này giúp backend xử lý API key AI, webhook thanh toán và script Python fine-tune gọn gàng hơn.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Tưởng thêm ¦"use client"¦ thì không chạy trên server chút nào:** Client Component vẫn được Next.js pre-render HTML lần đầu ở server → gọi ¦window¦ hoặc ¦localStorage¦ trực tiếp ngoài ¦useEffect¦ vẫn có thể lỗi ¦window is not defined¦.\n' +
          '- **Quên quy tắc ¦NEXT_PUBLIC_¦:** Mọi biến có ¦NEXT_PUBLIC_¦ đều bị công khai trong mã JS tải về máy khách.',
      },
    ],
    quiz: [
      {
        q: 'Trong Next.js App Router, nếu một component KHÔNG ghi `"use client"` ở dòng đầu thì nó là gì?',
        options: [
          'Client Component mặc định',
          'Server Component mặc định (không dùng được useState, useEffect hay onClick)',
          'API Route Handler',
          'Báo lỗi biên dịch ngay lập tức',
        ],
        answer: 1,
        explain: 'Trong App Router, mọi component mặc định là Server Component; chỉ thêm "use client" khi cần tương tác/hook phía trình duyệt.',
      },
      {
        q: 'Vì sao bạn KHÔNG bao giờ được đặt tên biến môi trường là `NEXT_PUBLIC_GEMINI_API_KEY`?',
        options: [
          'Vì Next.js chỉ cho phép 1 biến NEXT_PUBLIC_',
          'Vì mọi biến có tiền tố NEXT_PUBLIC_ đều bị nhúng công khai vào gói JS tải về trình duyệt, ai mở DevTools cũng lấy được key',
          'Vì biến NEXT_PUBLIC_ không đọc được trong Client Component',
          'Vì Vercel không hỗ trợ biến có dấu gạch dưới',
        ],
        answer: 1,
        explain: 'NEXT_PUBLIC_ dành cho cấu hình công khai (như URL API); khóa bí mật chỉ được để ở server.',
      },
      {
        q: 'Vì sao CopyPro tách `QueryClientProvider` và `AuthProvider` sang file `app/providers.tsx` ("use client") rồi mới nhúng vào `app/layout.tsx`?',
        options: [
          'Vì layout.tsx không nhận children',
          'Vì Context Provider bắt buộc chạy ở client, tách ra giúp layout.tsx vẫn là Server Component để xuất Metadata SEO',
          'Để không phải cài TanStack Query',
          'Vì Express yêu cầu như vậy',
        ],
        answer: 1,
        explain: 'Đây là pattern chuẩn của App Router để giữ Root Layout là Server Component.',
      },
      {
        q: 'Giữa SSG, ISR, SSR và CSR, trang dashboard cá nhân sau đăng nhập (dữ liệu riêng của từng người, không cần Google index) hợp kiểu nào nhất?',
        options: ['SSG', 'ISR', 'CSR (lấy dữ liệu ở client qua TanStack Query kèm cookie)', 'Static HTML thuần không JS'],
        answer: 2,
        explain: 'Dashboard cá nhân không cần SEO và dữ liệu riêng theo user nên dùng CSR với TanStack Query vừa mượt vừa dễ cache.',
      },
      {
        q: 'Khi dùng App Router (`app/`), `useRouter` và `usePathname` phải import từ gói nào?',
        options: ['next/router', 'next/navigation', 'react-router-dom', 'next/link'],
        answer: 1,
        explain: 'next/router là của Pages Router cũ; App Router dùng next/navigation.',
      },
    ],
    cards: [
      'cvt-next-why', 'cvt-next-app-router', 'cvt-next-server-client', 'cvt-next-rendering', 'cvt-next-navigation',
      'cvt-next-env', 'cvt-next-providers-layout', 'cvt-next-data-fetching', 'cvt-next-migration', 'cvt-next-image-seo',
    ],
    sources: [
      'https://nextjs.org/docs/app',
      'https://nextjs.org/docs/app/building-your-application/rendering/server-components',
      'https://nextjs.org/docs/app/building-your-application/configuring/environment-variables',
    ],
  },

  // ================================================================ 6. cv-axios-rhf
  {
    id: 'cv-axios-rhf',
    part: 'cv-fe',
    title: 'Axios, React Hook Form & Kiến trúc tầng Frontend (CopyPro)',
    minutes: 25,
    hook: 'Hai công cụ chạy xuyên suốt mọi màn hình CopyPro: Axios làm "anh shipper" gọi API Express và React Hook Form giúp gõ form không bị giật. Đọc bảng từ điển đầu bài trước cho nhẹ đầu nha!',
    goals: [
      'Hiểu trước hết các chữ tiếng Anh: Instance, withCredentials, Interceptor, Service Layer, Uncontrolled Input, register, handleSubmit, isSubmitting, watch, Resolver (Zod)',
      'Hình dung kiến trúc 3 tầng ở frontend CopyPro (Component → Query Hook → Service → Axios) và lý do React Hook Form mượt hơn useState',
      'Phân biệt axios vs fetch, phân loại 3 dạng lỗi axios và cách dùng formState.errors / isSubmitting / watch trong CopyPro',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu trong CopyPro?'],
        rows: [
          ['**Axios Instance**', 'Một bản cài đặt ¦axios¦ dùng chung cho cả app (cài sẵn địa chỉ API, timeout, cookie)', '¦src/lib/axios.ts¦'],
          ['**withCredentials: true**', 'Bật cờ bảo trình duyệt **tự đính kèm Cookie HttpOnly** khi gọi sang cổng backend khác', 'Bắt buộc để gửi JWT cookie'],
          ['**Interceptor**', 'Trạm chặn chung chạy **trước mọi request** hoặc **sau mọi response** (vd thấy 401 là tự dọn user)', 'Response interceptor trong ¦axios.ts¦'],
          ['**Service Layer**', 'Tầng gom toàn bộ lời gọi API ra 1 thư mục riêng để component không bị dính URL cứng', '¦src/services/*.ts¦'],
          ['**register / handleSubmit**', 'Hàm của React Hook Form: ¦register¦ nối ô input vào form; ¦handleSubmit¦ kiểm lỗi trước khi gửi', 'Form đăng nhập, quên mật khẩu, brief'],
          ['**isSubmitting**', 'Cờ ¦true¦ trong lúc đang gửi API → dùng khóa nút bấm tránh người dùng nhấn 2 lần', '¦formState.isSubmitting¦'],
          ['**watch()**', 'Theo dõi giá trị đang gõ của 1 ô để so sánh với ô khác (vd *"Nhập lại mật khẩu"*)', 'Trang đặt lại mật khẩu admin'],
          ['**Resolver (Zod)**', 'Bộ chuyển đổi để dùng 1 schema chung vừa kiểm lỗi form vừa tự suy kiểu TypeScript', 'Hướng nâng cấp từ hàm validate tay'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: 1 anh Shipper chung (Axios) & Tờ đơn viết xong mới nộp (RHF)',
        md: '- **Axios Instance + Interceptor:** Thay vì mỗi phòng ban (mỗi component) tự ra bưu điện khai lại địa chỉ server, tự đính cookie, tự dịch câu báo lỗi 401 → CopyPro thuê **1 anh shipper chung (`api = axios.create`)** đi qua **1 cổng kiểm soát (Interceptor)**: cứ gặp mã `401` là tự xóa thông tin đăng nhập cũ và lấy đúng câu thông báo từ backend mang về!\n' +
          '- **React Hook Form (Uncontrolled):** Nếu dùng `useState` cho 10 ô input, cứ bạn gõ **1 chữ** là cả cái form dài lại phải vẽ lại (re-render) 1 lần. React Hook Form để trình duyệt tự giữ chữ bạn viết trên **tờ đơn giấy (DOM)**; tới lúc bấm nút Nộp (`handleSubmit`), nó mới đọc một lượt qua `ref` rồi kiểm tra → vừa mượt vừa ngắn code!',
      },
      {
        type: 'sodo', title: 'Sơ đồ 3 tầng gọi API ở Frontend CopyPro',
        w: 680, h: 200,
        groups: [grp(14, 18, 652, 164, 'fe')],
        nodes: [
          box(28, 72, 136, 76, '1. Component', ['Chỉ vẽ UI,', 'gọi custom hook']),
          box(190, 72, 146, 76, '2. Query Hook', ['hooks/queries/*.ts', 'TanStack Query']),
          box(362, 72, 136, 76, '3. Service', ['services/*.ts', 'gọi đúng URL']),
          box(524, 72, 128, 76, '4. Axios chung', ['withCredentials,', 'bắt lỗi 401']),
        ],
        edges: [
          ar([[164, 110], [188, 110]]),
          ar([[336, 110], [360, 110]]),
          ar([[498, 110], [522, 110]]),
        ],
        texts: [
          hd(28, 42, 'Đổi đường dẫn API chỉ cần sửa đúng tầng Service, không đụng tới UI'),
        ],
      },
      {
        type: 'table', title: '1. So sánh Axios vs Fetch',
        head: ['So sánh', 'axios (CopyPro dùng)', 'fetch (có sẵn trình duyệt)'],
        rows: [
          ['**Mã lỗi 400 / 500**', 'Tự động **ném lỗi** nhảy vào ¦catch¦ / ¦onError¦', '**Không** ném lỗi (phải tự kiểm ¦if (!res.ok)¦)'],
          ['**Parse JSON**', 'Tự chuyển JSON vào ¦res.data¦', 'Phải tự gọi thêm ¦await res.json()¦'],
          ['**Interceptor & Timeout**', 'Có sẵn interceptor và ¦timeout: 15000¦', 'Phải tự viết hàm bọc và ¦AbortController¦'],
          ['**Gửi Cookie**', '¦withCredentials: true¦', '¦credentials: "include"¦'],
        ],
        note: 'Phân loại lỗi axios (thu hẹp kiểu TS bằng ¦axios.isAxiosError(err)¦): có **¦error.response¦** = server trả mã lỗi (400/401/500); có **¦error.request¦** mà không có response = rớt mạng/CORS/timeout; còn lại = lỗi cấu hình.',
      },
      {
        type: 'example', title: '2. Axios Instance & Response Interceptor (CopyPro src/lib/axios.ts)', lang: 'ts', run: false,
        code: R`import axios from 'axios';

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api',
  timeout: 15000,
  withCredentials: true, // trình duyệt tự gửi cookie HttpOnly JWT
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('user');
    }
    const backendMessage = error.response?.data?.message;
    if (backendMessage) error.message = backendMessage; // UI hiện đúng lỗi từ Express
    return Promise.reject(error);
  },
);`,
      },
      {
        type: 'example', title: '3. Form đặt lại mật khẩu với React Hook Form + watch() (CopyPro)', lang: 'tsx', run: false,
        code: R`const { register, handleSubmit, watch, formState: { errors, isSubmitting } } =
  useForm<ResetFormData>({ defaultValues: { otp: '', newPass: '', confirmPass: '' } });

const onSubmit = async (data: ResetFormData) => {
  await authService.resetPassword(data);
};

// Gắn vào JSX: dùng watch('newPass') để so với ô nhập lại mật khẩu
<input type="password" {...register('newPass', { validate: validateStrongPassword })} />
<input
  type="password"
  {...register('confirmPass', {
    validate: (val) => val === watch('newPass') || 'Mật khẩu nhập lại không khớp',
  })}
/>
{errors.confirmPass && <p className="text-red-500">{errors.confirmPass.message}</p>}
<button disabled={isSubmitting}>{isSubmitting ? 'Đang gửi...' : 'Đổi mật khẩu'}</button>`,
        note: 'CopyPro gom sẵn hàm kiểm tra ¦validateEmail¦, ¦validateStrongPassword¦ ở ¦src/lib/authValidation.ts¦ (trang quên mật khẩu admin có 2 form riêng ¦emailForm¦ và ¦resetForm¦). Nâng cấp lên production có thể dùng ¦zodResolver¦ để 1 schema vừa validate vừa sinh kiểu TypeScript.',
      },
      {
        type: 'say', title: 'Đi phỏng vấn: Frontend CopyPro tổ chức gọi API và form thế nào?',
        en: 'I use one shared axios instance with withCredentials: true so HttpOnly cookies are sent automatically, plus a response interceptor that clears local user data on 401 and forwards backend error messages. Above axios, I layer service files and TanStack Query hooks so components never hardcode API URLs. For forms, I use React Hook Form because uncontrolled inputs via refs avoid re-rendering on every keystroke, and I disable submit buttons with formState.isSubmitting.',
        vi: 'Em tạo một instance axios dùng chung bật withCredentials: true để trình duyệt tự gửi cookie HttpOnly, kèm response interceptor xóa user cục bộ khi gặp 401 và lấy đúng thông báo lỗi từ backend. Trên axios là lớp service và hook TanStack Query để component không dính tới URL API. Với form, em dùng React Hook Form vì input uncontrolled qua ref tránh re-render từng phím, và dùng formState.isSubmitting để khóa nút tránh bấm 2 lần.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Dùng ¦watch()¦ ở gốc form rất lớn:** ¦watch()¦ làm component re-render mỗi lần ô đó đổi → chỉ watch đúng 1 trường cần thiết hoặc dùng ¦getValues()¦ khi bấm submit.\n' +
          '- **Quên ¦withCredentials: true¦:** Đăng nhập xong nhưng mọi API tiếp theo đều bị 401 vì trình duyệt không chịu gửi cookie sang backend.',
      },
    ],
    quiz: [
      {
        q: 'Điểm khác nhau quan trọng khi xử lý mã HTTP 400 hoặc 500 giữa `axios` và `fetch` là gì?',
        options: [
          'Cả hai đều tự ném lỗi vào khối catch',
          'axios tự động reject Promise (vào catch) khi mã ngoài 2xx; fetch vẫn resolve bình thường, phải tự kiểm response.ok',
          'fetch tự parse JSON còn axios thì không',
          'axios không gửi được cookie còn fetch thì có',
        ],
        answer: 1,
        explain: 'HTTP 404 hay 500 không làm fetch reject (chỉ lỗi mạng mới reject), còn axios tự reject mọi mã ngoài 2xx.',
      },
      {
        q: 'Vì sao React Hook Form thường cho hiệu năng tốt hơn việc tạo 10 `useState` riêng cho 10 ô input?',
        options: [
          'Vì nó gửi form bằng WebSocket',
          'Vì nó dùng input uncontrolled kết hợp ref, không kích re-render cả component sau mỗi phím gõ',
          'Vì nó bỏ qua bước validation',
          'Vì nó chạy validation ở backend',
        ],
        answer: 1,
        explain: 'DOM tự giữ giá trị gõ vào và RHF đọc qua ref, giảm đáng kể số lần React phải re-render.',
      },
      {
        q: 'Trong CopyPro, `formState.isSubmitting` của React Hook Form thường dùng để làm gì?',
        options: [
          'Xóa trắng toàn bộ ô nhập ngay khi vừa bấm',
          'Khóa nút Submit (disabled) trong lúc API đang xử lý để ngăn người dùng bấm gửi trùng 2 lần',
          'Kiểm tra email có đúng định dạng không',
          'Đọc giá trị của ô mật khẩu mới',
        ],
        answer: 1,
        explain: 'isSubmitting là true trong suốt thời gian hàm async onSubmit đang chạy.',
      },
      {
        q: 'Trong lỗi ném ra bởi axios, `error.request` có giá trị nhưng `error.response` là `undefined` cho biết điều gì?',
        options: [
          'Server đã trả mã 500',
          'Request đã được gửi đi nhưng không nhận được phản hồi nào từ server (rớt mạng, server tắt, CORS chặn hoặc timeout)',
          'Người dùng gõ sai mật khẩu (401)',
          'Dữ liệu JSON bị sai ở Joi (400)',
        ],
        answer: 1,
        explain: 'Chỉ có error.request mà thiếu error.response nghĩa là trình duyệt không nhận được phản hồi từ server.',
      },
    ],
    cards: [
      'cvt-axios-vs-fetch', 'cvt-axios-instance', 'cvt-axios-interceptors', 'cvt-axios-errors', 'cvt-axios-service-layer',
      'cvt-rhf-why', 'cvt-rhf-register-submit', 'cvt-rhf-validation', 'cvt-rhf-errors-state', 'cvt-rhf-watch', 'cvt-rhf-schema',
    ],
    sources: [
      'https://axios-http.com/docs/interceptors',
      'https://react-hook-form.com/get-started',
    ],
  },

  // ================================================================ 7. cv-tq-zustand
  {
    id: 'cv-tq-zustand',
    part: 'cv-fe',
    title: 'TanStack Query & Zustand: Tách Server State vs Client State trong CopyPro',
    minutes: 30,
    hook: 'Bài cuối cùng của Phần Frontend! Sau khi đã biết React, Next.js và Axios, giờ xem CopyPro quản lý dữ liệu siêu gọn bằng bộ đôi TanStack Query + Zustand thế nào. Đọc bảng từ điển đầu bài trước cho quen hết các khái niệm nha!',
    goals: [
      'Hiểu trước hết các chữ tiếng Anh: Server State vs Client State, QueryClient, queryKey Factory, staleTime vs gcTime, useQuery vs useMutation, invalidateQueries vs setQueryData, Optimistic Update, Zustand Selector',
      'Hình dung dễ hiểu sự khác nhau giữa "sổ ghi đồ trong kho siêu thị" (TanStack Query) và "giỏ xách trên tay mình" (Zustand)',
      'Nắm cấu hình QueryClient, cách làm mới quota sau khi Generate và cách tránh re-render thừa với selector trong Zustand',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu trong CopyPro?'],
        rows: [
          ['**Server State**', 'Dữ liệu **gốc nằm trên server/DB**, trình duyệt chỉ mượn về xem (có thể bị cũ theo thời gian)', 'Danh sách bài, project, gói, quota → **TanStack Query**'],
          ['**Client State**', 'Trạng thái **chỉ sống trên trình duyệt** do giao diện tự quản lý', 'Thông tin user đăng nhập để vẽ menu → **Zustand**'],
          ['**useQuery / useMutation**', '¦useQuery¦ để **đọc** dữ liệu (GET); ¦useMutation¦ để **ghi/đổi** dữ liệu (POST/PATCH/DELETE)', '¦useContents¦ / ¦useGenerateContent¦'],
          ['**queryKey Factory**', 'Đặt tên khóa cache theo dạng cây (¦["contents", "list", p]¦) để xóa hàng loạt cực dễ', '¦contentKeys.all¦ dùng ¦as const¦'],
          ['**staleTime**', 'Thời gian dữ liệu được coi là **còn tươi** — mở lại trang trong lúc này lấy thẳng cache, **không gọi lại API**', 'CopyPro đặt **60 giây**'],
          ['**gcTime (cacheTime cũ)**', 'Thời gian **giữ cache nằm chờ trong RAM** sau khi rời trang; hết giờ mới dọn rác', 'CopyPro đặt **5 phút**'],
          ['**invalidateQueries**', 'Đánh dấu dữ liệu đó đã **cũ rồi** → TanStack Query tự động gọi API tải bản mới nhất', 'Làm mới danh sách bài & quota sau Generate'],
          ['**setQueryData**', 'Nhét **thẳng dữ liệu vừa tạo** vào cache để mở xem ngay lập tức khỏi tốn thêm 1 request', 'Xem ngay bài vừa Generate'],
          ['**Optimistic Update**', '**Cập nhật lạc quan:** hiện kết quả mới lên UI trước khi server trả lời; nếu lỗi thì hoàn lại như cũ', 'Biết lý thuyết để trả lời phỏng vấn'],
          ['**Zustand Selector**', 'Chỉ đăng ký lắng nghe **đúng 1 trường cần dùng** (¦s => s.user¦) để khỏi bị re-render oan khi trường khác đổi', '¦useAuthStore(s => s.hydrate)¦'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Sổ ghi hàng trong kho siêu thị vs Giỏ xách trên tay',
        md: '- **Server State (TanStack Query)** giống **tờ ghi số hàng trong kho siêu thị**: bạn vừa chép *"còn 5 chai sữa"*, 1 phút sau người khác mua mất rồi nên số bạn chép có thể **cũ (stale)**. Cần thư ký TanStack Query lo chuyện: trong 60 giây đầu coi như còn tươi (**¦staleTime¦**), khi bạn tự đi lấy 1 chai thì tự động cập nhật lại sổ (**¦invalidateQueries¦**), 2 màn hình cùng hỏi thì chỉ chạy vào kho 1 lần!\n' +
          '- **Client State (Zustand)** giống **món đồ nằm ngay trong giỏ xách trên tay bạn**: bạn biết chắc chắn 100% có gì bên trong (ai đang đăng nhập, menu nào đang mở).\n' +
          '- **Tại sao KHÔNG chép hàng trong kho (API) vào Zustand?** Vì chép sang là tạo ra **2 cuốn sổ dễ ghi lệch nhau** (two sources of truth)!',
      },
      {
        type: 'text', title: '1. TanStack Query trong CopyPro: Cấu hình, useQuery & useMutation',
        md: '- **Vì sao hơn tự viết ¦useEffect + useState¦?** Không lặp code ¦loading/error¦ ở mọi trang, chống gọi trùng, chống **race condition** (request cũ về sau đè request mới), tự chia sẻ cache giữa mọi component.\n' +
          '- **Cấu hình mặc định ¦QueryClient¦ (¦src/lib/queryClient.ts¦):** ¦staleTime: 60s¦, ¦gcTime: 5 phút¦, ¦retry: 1¦, tắt ¦refetchOnWindowFocus¦, và **mutation ¦retry: 0¦** (không tự gửi lại POST tạo bài hay thanh toán!).\n' +
          '- **¦enabled¦ của ¦useQuery¦:** ¦useContent(id)¦ đặt ¦enabled: !!id¦ để chưa có ¦id¦ thì tạm tắt không gọi API.\n' +
          '- **¦useMutation¦:** gọi bằng ¦mutate()¦ hoặc ¦mutateAsync()¦ (trả Promise để ¦await¦), xử lý kết quả trong ¦onSuccess / onError / onSettled¦.',
      },
      {
        type: 'example', title: '2. Query Key Factory, setQueryData & invalidateQueries sau khi Generate', lang: 'ts', run: false,
        code: R`// 1. Query Key Factory: mọi key con đều bắt đầu bằng ['contents']
export const contentKeys = {
  all: ['contents'] as const,
  list: (params: ListParams) => [...contentKeys.all, 'list', params] as const,
  trash: (params: ListParams) => [...contentKeys.all, 'trash', params] as const,
  detail: (id: string) => [...contentKeys.all, 'detail', id] as const,
};

// 2. Sau khi Generate thành công: vừa xem ngay, vừa đồng bộ danh sách & quota
export function useGenerateContent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: contentService.generate,
    onSuccess: (created) => {
      qc.setQueryData(contentKeys.detail(created.id), created); // mở xem ngay khỏi gọi lại
      qc.invalidateQueries({ queryKey: contentKeys.all });      // làm mới mọi list & trash
      qc.invalidateQueries({ queryKey: billingKeys.all });      // cập nhật số quota vừa trừ
    },
  });
}`,
        note: '**Optimistic Update (cập nhật lạc quan):** trong ¦onMutate¦ hủy query đang chạy, sao lưu cache cũ rồi sửa cache ngay; lỗi thì trả lại bản cũ trong ¦onError¦; cuối cùng ¦onSettled¦ gọi ¦invalidateQueries¦ để khớp server. CopyPro hiện dùng ¦invalidateQueries¦ sau ¦onSuccess¦ cho chắc chắn.',
      },
      {
        type: 'text', title: '3. Zustand trong CopyPro: Store, Selector, Async Action & So với Redux/Context',
        md: '- **Tạo store & Async action:** ¦useAuthStore = create<AuthState>((set, get) => ({ user, isLoading, login: async (...) => { ... set({ user, isLoading: false }); } }))¦. Action viết ¦async¦ trực tiếp, gọi ¦POST /auth/.../login¦, ¦GET /auth/.../me¦ (¦hydrate¦), ¦POST /auth/.../logout¦.\n' +
          '- **Selector chống re-render (rất hay hỏi):** viết ¦useAuthStore(s => s.hydrate)¦ chỉ vẽ lại khi ¦hydrate¦ đổi; viết ¦useAuthStore()¦ không selector sẽ vẽ lại mỗi khi **bất kỳ trường nào** trong store đổi!\n' +
          '- **Persistence:** Zustand có middleware ¦persist¦; CopyPro tự lưu ¦user¦ và tùy chọn *"nhớ đăng nhập 30 ngày"* ở ¦localStorage¦ và chạy ¦hydrate()¦ lúc mở app (JWT thật nằm ở HttpOnly cookie).\n' +
          '- **Zustand vs Redux Toolkit vs Context:** **Context** hợp dữ liệu ít đổi (đổi liên tục làm render lại cả cây con); **Zustand** gọn nhẹ, không cần Provider, chọn bằng selector → hợp CopyPro; **Redux Toolkit** quy ước chặt, DevTools mạnh → hợp dự án lớn đông người.',
      },
      {
        type: 'say', title: 'Đi phỏng vấn: Vì sao CopyPro dùng cả TanStack Query lẫn Zustand?',
        en: 'I separate server state from client state. Server data like generated posts, projects, and billing quotas lives in TanStack Query, which handles caching, deduplication, staleTime, and invalidation automatically—for example, after generating content I invalidate the content list and billing quota queries. Zustand only holds client auth state like the current user and loading flag, and components subscribe with selectors so they do not re-render unnecessarily.',
        vi: 'Em tách riêng server state với client state. Dữ liệu từ server như bài viết, project và quota gói cước nằm trong TanStack Query để tự lo cache, chống gọi trùng, staleTime và invalidate—ví dụ sau khi Generate xong em invalidate danh sách bài và quota. Còn Zustand chỉ giữ trạng thái đăng nhập phía client như thông tin user và isLoading, kèm selector để component không bị render lại thừa.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Nhầm ¦staleTime¦ với ¦gcTime¦:** ¦staleTime¦ quyết định *khi nào gọi lại API*; ¦gcTime¦ quyết định *khi nào xóa hẳn cache khỏi RAM sau khi rời trang*.\n' +
          '- **Để ¦mutation¦ tự ¦retry¦:** Rất dễ sinh bài 2 lần hoặc trừ quota 2 lần khi mạng chập chờn — luôn đặt ¦mutations: { retry: 0 }¦.',
      },
    ],
    quiz: [
      {
        q: 'Trong TanStack Query v5, `staleTime: 60_000` và `gcTime: 300_000` khác nhau chỗ nào?',
        options: [
          'Hai tùy chọn hoàn toàn giống nhau, chỉ đổi tên',
          'staleTime là thời gian dữ liệu được coi là còn tươi (không tự refetch); gcTime là thời gian giữ cache trong RAM sau khi không còn component nào dùng',
          'staleTime dùng cho mutation còn gcTime dùng cho query',
          'gcTime luôn phải nhỏ hơn staleTime',
        ],
        answer: 1,
        explain: 'Trong khoảng staleTime, mở lại màn hình lấy thẳng cache không gọi API. Khi rời trang, cache nằm chờ trong gcTime trước khi bị dọn.',
      },
      {
        q: 'Trong CopyPro, vì sao sau khi `useGenerateContent` thành công lại gọi cả `setQueryData` lẫn `invalidateQueries`?',
        options: [
          'setQueryData ghi thẳng bài mới vào cache chi tiết để mở xem ngay; invalidateQueries đánh dấu cũ để tải lại danh sách bài và quota billing mới nhất',
          'Vì invalidateQueries không chạy được nếu thiếu setQueryData',
          'Để lưu bài viết xuống localStorage',
          'Để đăng xuất người dùng khỏi Zustand',
        ],
        answer: 0,
        explain: 'Kết hợp cả hai giúp vừa xem chi tiết tức thì không tốn thêm request, vừa đồng bộ lại số quota còn lại và danh sách bài.',
      },
      {
        q: 'Viết `const { user } = useAuthStore()` so với `const user = useAuthStore(s => s.user)` trong Zustand khác nhau thế nào?',
        options: [
          'Không khác gì nhau',
          'Cách đầu đăng ký toàn bộ store nên bất kỳ trường nào (như isLoading) đổi cũng re-render; cách sau chỉ re-render khi đúng `user` đổi',
          'Cách sau không chạy được trong TypeScript',
          'Cách đầu tự động lưu vào localStorage',
        ],
        answer: 1,
        explain: 'Luôn truyền selector trong Zustand để tránh re-render thừa.',
      },
      {
        q: 'Cấu trúc Query Key Factory (`contentKeys.all = ["contents"] as const`, `contentKeys.list(p) = [...contentKeys.all, "list", p]`) mang lại lợi ích gì nhất?',
        options: [
          'Cho phép gọi invalidateQueries({ queryKey: contentKeys.all }) một lần là làm mới toàn bộ list, trash và detail liên quan',
          'Tự động mã hóa dữ liệu trước khi gửi lên server',
          'Giảm dung lượng file bundle xuống một nửa',
          'Không cần dùng axios nữa',
        ],
        answer: 0,
        explain: 'TanStack Query khớp tiền tố (prefix matching): invalidate ["contents"] sẽ làm mới mọi key bắt đầu bằng ["contents"].',
      },
      {
        q: 'Vì sao không nên chép danh sách bài viết từ API vào Zustand để dùng chung với TanStack Query?',
        options: [
          'Vì Zustand không lưu được mảng',
          'Vì tạo ra hai nguồn sự thật (two sources of truth) dễ lệch dữ liệu khi bài viết bị sửa hoặc xóa',
          'Vì Zustand chỉ chạy trên server',
          'Vì TanStack Query cấm cài chung Zustand',
        ],
        answer: 1,
        explain: 'Mỗi loại dữ liệu chỉ nên có đúng 1 nơi quản lý: server state cho TanStack Query, client state cho Zustand.',
      },
    ],
    cards: [
      'cvt-tq-why', 'cvt-tq-setup', 'cvt-tq-usequery', 'cvt-tq-query-keys', 'cvt-tq-usemutation',
      'cvt-tq-invalidate-setdata', 'cvt-tq-stale-gc', 'cvt-tq-optimistic', 'cvt-tq-vs-zustand',
      'cvt-zustand-basics', 'cvt-zustand-selectors', 'cvt-zustand-async-actions', 'cvt-zustand-vs-redux-context', 'cvt-zustand-persistence',
    ],
    sources: [
      'https://tanstack.com/query/latest/docs/framework/react/overview',
      'https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults',
      'https://zustand.docs.pmnd.rs/getting-started/introduction',
    ],
  },
];
