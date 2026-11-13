var QB = window.QB = window.QB || { mcq: [], essays: [], notes: {} };
(function () {
  const M = (id, topic, level, q, options, answer, explain) =>
    QB.mcq.push({ id, module: 'A', topic, level, type: 'mcq', q, options, answer, explain });
  const N = (id, topic, level, q, answer, tol, explain, answerText) =>
    QB.mcq.push({ id, module: 'A', topic, level, type: 'numeric', q, answer, tol, explain, answerText });

  // ---------- Phần trăm, tỉ lệ, ROI ----------
  const T1 = 'Phần trăm & tỉ lệ';
  M('A01', T1, 1, 'Giá một gói API tăng 20%, tháng sau lại giảm 20%. So với giá ban đầu, giá hiện tại:',
    ['Không đổi', 'Giảm 4%', 'Tăng 4%', 'Giảm 2%'], 1,
    'x·1,2·0,8 = 0,96x → giảm 4%. Tăng rồi giảm cùng a% luôn cho x(1 − a²).');
  M('A02', T1, 1, 'Tỉ lệ lỗi của mô hình giảm từ 5% xuống 4%. Phát biểu nào **chính xác**?',
    ['Tỉ lệ lỗi giảm 1%, tương đương giảm 1 điểm phần trăm',
     'Tỉ lệ lỗi giảm 1 điểm phần trăm, tức giảm tương đối 20%',
     'Tỉ lệ lỗi giảm 25% tương đối',
     'Tỉ lệ lỗi giảm 4 điểm phần trăm'], 1,
    'Chênh lệch tuyệt đối 5% − 4% = 1 **điểm phần trăm**. Giảm tương đối = 1/5 = 20%.');
  N('A03', T1, 2, 'Nhóm khách 1 có 200 người, tỉ lệ chuyển đổi 10%. Nhóm 2 có 800 người, tỉ lệ chuyển đổi 5%. Tỉ lệ chuyển đổi **chung** của cả hai nhóm là bao nhiêu? (nhập 0,xx hoặc xx%)',
    0.06, 0.0005,
    'Số người chuyển đổi = 200·0,1 + 800·0,05 = 20 + 40 = 60 trên 1.000 người → 6%. Bẫy: lấy trung bình cộng (10% + 5%)/2 = 7,5% là sai vì hai nhóm khác cỡ.', '0,06 (6%)');
  M('A04', T1, 1, 'Thưởng dự án 50 triệu đồng chia cho 3 thành viên theo tỉ lệ đóng góp 2 : 3 : 5. Người đóng góp nhiều nhất nhận:',
    ['20 triệu', '25 triệu', '16,7 triệu', '30 triệu'], 1,
    'Tổng phần = 10, mỗi phần 5 triệu. Người thứ ba: 5 × 5 = 25 triệu.');
  M('A05', T1, 2, 'Một sản phẩm giảm giá 30% rồi giảm tiếp 20% trên giá đã giảm. Tổng mức giảm so với giá gốc là:',
    ['50%', '44%', '56%', '46%'], 1,
    'Giá còn lại: 0,7 × 0,8 = 0,56 → giảm 44%, không phải 30% + 20% = 50%.');

  const T2 = 'ROI & quyết định';
  N('A06', T2, 2, 'Triển khai chatbot tốn 120 triệu một lần, chi phí vận hành 10 triệu/tháng, giúp tiết kiệm 40 triệu/tháng tiền nhân sự. Sau bao nhiêu **tháng** thì hoàn vốn?',
    4, 0.01, 'Lợi ích ròng mỗi tháng = 40 − 10 = 30 triệu. Hoàn vốn = 120 / 30 = 4 tháng.', '4 tháng');
  M('A07', T2, 2, 'Dự án A: 60% khả năng lãi 100 triệu, 40% khả năng lỗ 50 triệu. Dự án B: chắc chắn lãi 35 triệu. Nếu chỉ dựa vào **giá trị kỳ vọng**, nên chọn:',
    ['Dự án A vì kỳ vọng 40 triệu > 35 triệu', 'Dự án B vì kỳ vọng cao hơn', 'Hai dự án như nhau', 'Dự án A vì kỳ vọng 60 triệu'], 0,
    'E[A] = 0,6·100 + 0,4·(−50) = 60 − 20 = 40 triệu > 35 triệu. (Trên thực tế còn phải cân nhắc rủi ro.)');
  M('A08', T2, 1, 'Dự án AI đầu tư 200 triệu, sau 1 năm mang lại lợi ích 500 triệu. ROI là:',
    ['250%', '150%', '300%', '40%'], 1, 'ROI = (500 − 200)/200 = 1,5 = 150%.');

  const T3 = 'Chi phí token & độ trễ';
  N('A09', T3, 2, 'Một ứng dụng gửi 10.000 request/ngày, mỗi request có 1.500 token đầu vào và 500 token đầu ra. Giá: 0,5 USD / 1 triệu token vào, 1,5 USD / 1 triệu token ra. Chi phí mỗi ngày là bao nhiêu **USD**?',
    15, 0.01, 'Token vào: 10.000 × 1.500 = 15 triệu → 15 × 0,5 = 7,5 USD. Token ra: 10.000 × 500 = 5 triệu → 5 × 1,5 = 7,5 USD. Tổng 15 USD.', '15 USD');
  N('A10', T3, 3, 'Một agent chạy 4 bước. Ngữ cảnh ban đầu 2.000 token; sau mỗi bước, kết quả tool thêm 500 token vào ngữ cảnh. Mỗi bước gửi **toàn bộ** ngữ cảnh hiện tại cho LLM. Tổng số token **đầu vào** của 4 bước là bao nhiêu?',
    11000, 0.5, 'Bước 1: 2.000; bước 2: 2.500; bước 3: 3.000; bước 4: 3.500 → tổng 11.000 token. Ngữ cảnh cộng dồn nên chi phí agent tăng nhanh hơn tuyến tính theo số bước.', '11.000 token');
  M('A11', T3, 2, 'Pipeline RAG: truy hồi từ 2 nguồn **song song** (200 ms và 350 ms), sau đó rerank 300 ms, rồi LLM sinh câu trả lời 1.500 ms (tuần tự). Tổng độ trễ là:',
    ['2.350 ms', '2.150 ms', '1.850 ms', '2.000 ms'], 1,
    'Song song lấy bước chậm nhất: 350 ms. Tổng = 350 + 300 + 1.500 = 2.150 ms.');
  N('A12', T3, 1, 'LLM có TTFT (thời gian ra token đầu tiên) 0,5 giây, tốc độ sinh 50 token/giây. Sinh câu trả lời 200 token mất khoảng bao nhiêu **giây**?',
    4.5, 0.01, 'Thời gian ≈ TTFT + số token/tốc độ = 0,5 + 200/50 = 4,5 giây.', '4,5 giây');

  // ---------- Xác suất ----------
  const T4 = 'Xác suất cơ bản';
  N('A13', T4, 2, 'Tập 1.000 ảnh, mô hình đoán đúng 800 ảnh và sai 200 ảnh. Chọn ngẫu nhiên đồng thời 2 ảnh. Xác suất có **ít nhất 1** ảnh được đoán đúng là bao nhiêu? (làm tròn 3 chữ số thập phân)',
    0.96016, 0.0015,
    'Dùng biến cố đối "cả 2 ảnh đều sai": C(200,2)/C(1000,2) = 19.900/499.500 ≈ 0,0398. Vậy P = 1 − 0,0398 ≈ 0,960.', '≈ 0,960');
  M('A14', T4, 1, 'Mô hình trả lời đúng mỗi câu với xác suất 0,9, các câu độc lập. Xác suất trả lời đúng **cả 3** câu là:',
    ['0,9', '0,729', '0,271', '0,999'], 1, '0,9³ = 0,729. (0,271 là xác suất sai ít nhất 1 câu.)');
  M('A15', T4, 2, 'Một agent phải hoàn thành 5 bước nối tiếp, mỗi bước thành công với xác suất 0,95 (độc lập). Xác suất agent hoàn thành toàn bộ nhiệm vụ xấp xỉ:',
    ['0,95', '0,77', '0,60', '0,23'], 1, '0,95⁵ ≈ 0,774. Chuỗi càng dài, tỉ lệ thành công tổng càng giảm.');
  M('A16', T4, 2, 'Mỗi email spam có 2% khả năng lọt qua bộ lọc (độc lập). Nhận 50 email spam, xác suất có **ít nhất một** email lọt qua xấp xỉ:',
    ['0,02', '0,36', '0,64', '1,00'], 2, 'P = 1 − 0,98⁵⁰ ≈ 1 − 0,364 = 0,636.');
  M('A17', T4, 2, 'Tung 2 đồng xu cân đối. Biết rằng có **ít nhất một** mặt ngửa. Xác suất cả hai đều ngửa là:',
    ['1/2', '1/3', '1/4', '2/3'], 1, 'Không gian còn lại: {NS, SN, NN} (3 khả năng bằng nhau). Chỉ NN thoả → 1/3.');
  M('A18', T4, 1, 'Có bao nhiêu cách chọn 3 người từ 8 người để lập một nhóm (không phân biệt vai trò)?',
    ['56', '336', '24', '512'], 0, 'C(8,3) = 8·7·6/(3·2·1) = 56. 336 là chỉnh hợp (có thứ tự).');
  M('A19', T4, 2, 'Cho P(A) = 0,5; P(B) = 0,4; P(A∩B) = 0,2. Khẳng định nào đúng?',
    ['A và B xung khắc, P(A∪B) = 0,9', 'A và B độc lập, P(A∪B) = 0,7', 'A và B độc lập, P(A∪B) = 0,9', 'A và B không độc lập, P(A∪B) = 0,7'], 1,
    'P(A)·P(B) = 0,2 = P(A∩B) → độc lập. P(A∪B) = 0,5 + 0,4 − 0,2 = 0,7.');

  const T5 = 'Xác suất có điều kiện & Bayes';
  M('A20', T5, 2, 'Một bệnh có tỉ lệ mắc 1%. Xét nghiệm có độ nhạy 90% và tỉ lệ dương tính giả 9%. Một người xét nghiệm dương tính. Xác suất người đó thực sự mắc bệnh xấp xỉ:',
    ['90%', '50%', '9%', '1%'], 2,
    'P(bệnh|+) = 0,9·0,01 / (0,9·0,01 + 0,09·0,99) = 0,009/0,0981 ≈ 9,2%. Bẫy tỉ lệ nền thấp.');
  N('A21', T5, 3, '0,5% giao dịch là gian lận. Mô hình phát hiện được 95% giao dịch gian lận, nhưng gắn cờ nhầm 2% giao dịch hợp lệ. Một giao dịch bị gắn cờ: xác suất nó thật sự là gian lận? (làm tròn 3 chữ số thập phân)',
    0.1927, 0.004,
    'Gian lận và bị cờ: 0,005·0,95 = 0,00475. Hợp lệ bị cờ: 0,995·0,02 = 0,0199. P = 0,00475/(0,00475 + 0,0199) ≈ 0,193. Dù mô hình "95%", chỉ ~19% cờ là gian lận thật.', '≈ 0,193');
  M('A22', T5, 1, 'Có 1.000 người dùng: 600 dùng mobile (60 người mua hàng), 400 dùng desktop (80 người mua hàng). Chọn ngẫu nhiên một người **đã mua hàng**, xác suất người đó dùng desktop là:',
    ['0,2', '0,4', '4/7', '0,08'], 2, 'Tổng số người mua = 140. P(desktop | mua) = 80/140 = 4/7 ≈ 0,571.');
  M('A23', T5, 1, 'Trong phễu bán hàng: 40% người xem quảng cáo bấm vào link, 25% người bấm link tải app. Tỉ lệ người xem quảng cáo tải app là:',
    ['65%', '10%', '25%', '15%'], 1, '0,4 × 0,25 = 0,1 = 10%.');
  M('A24', T5, 1, 'Câu "xét nghiệm có độ nhạy 99%" nghĩa là:',
    ['P(mắc bệnh | dương tính) = 99%', 'P(dương tính | mắc bệnh) = 99%', 'P(âm tính | không bệnh) = 99%', '99% kết quả xét nghiệm là đúng'], 1,
    'Độ nhạy (recall) = P(dương tính | mắc bệnh). P(âm | không bệnh) là độ đặc hiệu. P(bệnh | dương) cần thêm tỉ lệ nền để tính.');
  N('A25', T5, 2, 'Máy A sản xuất 60% sản phẩm với tỉ lệ lỗi 2%; máy B sản xuất 40% với tỉ lệ lỗi 5%. Lấy ngẫu nhiên một sản phẩm **bị lỗi**, xác suất nó do máy B sản xuất là bao nhiêu?',
    0.625, 0.002, 'P(lỗi) = 0,6·0,02 + 0,4·0,05 = 0,012 + 0,02 = 0,032. P(B | lỗi) = 0,02/0,032 = 0,625.', '0,625');

  // ---------- Kỳ vọng, phương sai, phân phối ----------
  const T6 = 'Kỳ vọng & phương sai';
  N('A26', T6, 2, 'Gieo một con xúc xắc 6 mặt cân đối. Phương sai của số chấm là bao nhiêu? (làm tròn 2 chữ số thập phân hoặc nhập phân số)',
    35 / 12, 0.01, 'E[X] = 3,5. E[X²] = 91/6. Var = 91/6 − 3,5² = 35/12 ≈ 2,92.', '35/12 ≈ 2,92');
  M('A27', T6, 1, 'X có E[X] = 4 và Var(X) = 9. Đặt Y = 2X + 3. Khi đó:',
    ['E[Y] = 11, Var(Y) = 21', 'E[Y] = 11, Var(Y) = 36', 'E[Y] = 8, Var(Y) = 18', 'E[Y] = 11, Var(Y) = 18'], 1,
    'E[aX+b] = aE[X] + b = 11. Var(aX+b) = a²Var(X) = 4·9 = 36 (hằng số b không ảnh hưởng phương sai).');
  M('A28', T6, 2, 'X và Y độc lập, Var(X) = 4, Var(Y) = 9. Var(X − Y) bằng:',
    ['5', '13', '−5', '36'], 1, 'Với biến độc lập: Var(X − Y) = Var(X) + Var(Y) = 13. Phương sai luôn cộng.');
  N('A29', T6, 2, 'Biến X nhận giá trị 0, 1, 2 với xác suất lần lượt 0,5; 0,3; 0,2. Tính Var(X).',
    0.61, 0.001, 'E[X] = 0,3 + 0,4 = 0,7. E[X²] = 0,3 + 0,8 = 1,1. Var = 1,1 − 0,49 = 0,61.', '0,61');
  M('A30', T6, 1, 'Trò chơi: trả 10.000đ để chơi, 10% khả năng thắng 50.000đ, 90% không nhận gì. Lợi nhuận kỳ vọng của người chơi mỗi lượt là:',
    ['+5.000đ', '−5.000đ', '0đ', '−10.000đ'], 1, 'E = 0,1·50.000 − 10.000 = −5.000đ.');

  const T7 = 'Phân phối xác suất';
  M('A31', T7, 2, 'Số request đến API trung bình 3 request/giây, theo phân phối Poisson. Xác suất trong 1 giây **không có** request nào xấp xỉ:',
    ['0', '0,05', '0,33', '0,22'], 1, 'P(X=0) = e^(−3) ≈ 0,0498.');
  M('A32', T7, 1, 'Đại lượng nào phù hợp nhất với **phân phối mũ**?',
    ['Số request đến trong 1 phút', 'Thời gian giữa hai request liên tiếp', 'Số câu đúng trong 10 câu', 'Chiều cao sinh viên'], 1,
    'Poisson đếm số sự kiện (rời rạc); phân phối mũ mô tả **thời gian chờ** giữa hai sự kiện Poisson (liên tục).');
  M('A33', T7, 1, 'X ~ B(n = 10, p = 0,2). Kỳ vọng và phương sai của X là:',
    ['2 và 1,6', '2 và 2', '0,2 và 0,16', '2 và 0,4'], 0, 'E = np = 2; Var = np(1 − p) = 10·0,2·0,8 = 1,6.');
  M('A34', T7, 1, 'Độ trễ API xấp xỉ phân phối chuẩn với trung bình 200 ms, độ lệch chuẩn 20 ms. Khoảng bao nhiêu phần trăm request có độ trễ trong khoảng 160–240 ms?',
    ['68%', '95%', '99,7%', '50%'], 1, '160–240 là μ ± 2σ → khoảng 95% (quy tắc 68–95–99,7).');
  M('A35', T7, 3, 'Thời gian chờ xe buýt theo phân phối mũ, trung bình 5 phút. Bạn đã chờ 10 phút. Xác suất phải chờ **thêm** hơn 5 phút nữa là:',
    ['e^(−1) ≈ 0,37', 'e^(−3) ≈ 0,05', '0', 'e^(−2) ≈ 0,14'], 0,
    'Phân phối mũ không có trí nhớ: P(chờ thêm > 5) = e^(−5/5) = e^(−1) ≈ 0,37, không phụ thuộc đã chờ bao lâu.');
  M('A36', T7, 2, 'Có 1.000 giao dịch, mỗi giao dịch lỗi độc lập với xác suất 0,002. Số giao dịch lỗi xấp xỉ phân phối nào?',
    ['Chuẩn N(2, 2)', 'Poisson với λ = 2', 'Đều trên [0, 1000]', 'Mũ với trung bình 2'], 1,
    'Nhị thức với n lớn, p nhỏ, np = 2 vừa phải → xấp xỉ Poisson(λ = np = 2).');

  // ---------- Thống kê ----------
  const T8 = 'Thống kê & A/B test';
  M('A37', T8, 1, 'Độ trễ 5 request (ms): 100, 120, 110, 130, 2.000. Đại lượng nào mô tả tốt nhất độ trễ "thường gặp"?',
    ['Trung bình = 492 ms', 'Trung vị = 120 ms', 'Lớn nhất = 2.000 ms', 'Tổng = 2.460 ms'], 1,
    'Trung vị bền với ngoại lai (2.000 ms). Trung bình bị kéo lên 492 ms, không đại diện.');
  M('A38', T8, 1, 'Muốn sai số chuẩn (SE) của trung bình mẫu giảm còn **một nửa**, cần tăng cỡ mẫu lên:',
    ['2 lần', '4 lần', '√2 lần', '8 lần'], 1, 'SE = σ/√n. Để SE giảm 2 lần, √n tăng 2 lần → n tăng 4 lần.');
  M('A39', T8, 2, 'A/B test cho p-value = 0,03. Diễn giải nào **đúng**?',
    ['Xác suất giả thuyết H₀ đúng là 3%', 'Phiên bản B tốt hơn A với xác suất 97%',
     'Nếu H₀ đúng (không có khác biệt), xác suất quan sát được khác biệt lớn như vậy hoặc hơn là 3%', 'Hiệu ứng của B là 3%'], 2,
    'p-value là xác suất của dữ liệu (cực đoan như vậy) **giả sử H₀ đúng**, không phải xác suất H₀ đúng.');
  M('A40', T8, 1, 'Sai lầm loại I trong kiểm định là:',
    ['Không bác bỏ H₀ khi H₀ sai', 'Bác bỏ H₀ khi H₀ thực ra đúng', 'Chọn cỡ mẫu quá nhỏ', 'Dùng sai kiểm định'], 1,
    'Loại I = báo động giả (false positive), xác suất là α. Loại II = bỏ sót (β); power = 1 − β.');
  M('A41', T8, 2, 'Một A/B test theo dõi 20 chỉ số độc lập với α = 0,05, thực tế phiên bản mới không thay đổi gì. Kỳ vọng có khoảng bao nhiêu chỉ số "có ý nghĩa thống kê" do ngẫu nhiên?',
    ['0', '1', '5', '20'], 1, '20 × 0,05 = 1. Đây là vấn đề đa kiểm định; có thể dùng hiệu chỉnh Bonferroni (α/20).');
  M('A42', T8, 2, 'Khảo sát 400 người, 50% hài lòng. Khoảng tin cậy 95% xấp xỉ cho tỉ lệ hài lòng là:',
    ['45% – 55%', '49% – 51%', '40% – 60%', '47,5% – 52,5%'], 0,
    'SE = √(0,5·0,5/400) = 0,025. Biên = 1,96·0,025 ≈ 0,049 → khoảng 45,1% – 54,9%.');
  M('A43', T8, 2, 'Muốn phát hiện hiệu ứng (MDE) nhỏ bằng **một nửa** so với kế hoạch ban đầu, cỡ mẫu mỗi nhóm cần:',
    ['Gấp đôi', 'Gấp 4', 'Giữ nguyên', 'Giảm một nửa'], 1, 'Cỡ mẫu tỉ lệ nghịch với MDE² → MDE giảm 2 lần thì n tăng 4 lần.');
  M('A44', T8, 1, 'SLO của hệ thống là "p95 độ trễ < 300 ms". Điều này nghĩa là:',
    ['Độ trễ trung bình dưới 300 ms', '95% request có độ trễ không quá 300 ms', 'Có tối đa 5 request chậm hơn 300 ms', '95 ms là độ trễ tối đa'], 1,
    'p95 là phân vị thứ 95: 95% quan sát nhỏ hơn hoặc bằng giá trị đó.');
  M('A45', T8, 3, 'A/B test chia ngẫu nhiên 50/50 cho 10.000 người, nhưng nhóm A có 5.400 người còn nhóm B 4.600 người. Nên làm gì?',
    ['Bình thường, cứ đọc kết quả', 'Nghi ngờ lỗi phân nhóm (sample ratio mismatch), kiểm tra hệ thống trước khi tin kết quả',
     'Bỏ bớt 800 người nhóm A cho cân bằng rồi phân tích', 'Kéo dài test thêm vài ngày là sẽ cân bằng'], 1,
    'Với 10.000 người, lệch 54/46 là cực kỳ khó xảy ra do ngẫu nhiên → dấu hiệu SRM (lỗi gán nhóm, lỗi log). Kết quả không đáng tin cho tới khi tìm ra nguyên nhân.');

  // ---------- Đại số tuyến tính ----------
  const T9 = 'Đại số tuyến tính';
  N('A46', T9, 1, 'Tính cosine giữa hai vector a = (1, 0, 1) và b = (0, 1, 1).',
    0.5, 0.001, 'a·b = 0 + 0 + 1 = 1. ‖a‖ = ‖b‖ = √2. cos = 1/(√2·√2) = 0,5.', '0,5');
  M('A47', T9, 1, 'Ma trận A cỡ 3×4, B cỡ 4×2. Phát biểu nào đúng?',
    ['AB có cỡ 3×2; BA không xác định', 'AB có cỡ 4×4', 'AB và BA đều có cỡ 3×2', 'AB không xác định'], 0,
    '(3×4)·(4×2) = 3×2. BA = (4×2)·(3×4): số cột của B (2) ≠ số hàng của A (3) → không nhân được.');
  M('A48', T9, 2, 'Cho A = [[2, 1], [4, 3]] (ma trận 2×2). det(3A) bằng:',
    ['6', '18', '54', '2'], 1, 'det(A) = 2·3 − 1·4 = 2. Với ma trận n×n: det(kA) = kⁿ·det(A) = 3²·2 = 18.');
  M('A49', T9, 1, 'Ma trận [[1, k], [2, 4]] **không khả nghịch** khi k bằng:',
    ['1', '2', '4', '8'], 1, 'det = 1·4 − 2k = 0 → k = 2.');
  M('A50', T9, 1, 'Trị riêng của ma trận tam giác trên [[3, 1], [0, 4]] là:',
    ['3 và 4', '1 và 0', '3 và 1', '7 và 12'], 0, 'Ma trận tam giác có trị riêng nằm trên đường chéo chính: 3 và 4.');
  M('A51', T9, 2, 'Trị riêng của A = [[4, 1], [2, 3]] là:',
    ['2 và 5', '1 và 6', '3 và 4', '−2 và −5'], 0,
    'det(A − λI) = (4 − λ)(3 − λ) − 2 = λ² − 7λ + 10 = 0 → λ = 2, 5. Kiểm tra: tổng = vết = 7, tích = det = 10.');
  M('A52', T9, 1, 'Ma trận 2×2 có hai trị riêng 2 và 5. Vết (trace) và định thức của nó lần lượt là:',
    ['7 và 10', '10 và 7', '3 và 10', '7 và 3'], 0, 'Vết = tổng trị riêng = 7; định thức = tích trị riêng = 10.');
  N('A53', T9, 2, 'PCA trên dữ liệu 4 chiều cho các trị riêng của ma trận hiệp phương sai: 5, 3, 1, 1. Giữ 2 thành phần chính đầu tiên thì giữ lại bao nhiêu phần trăm phương sai?',
    0.8, 0.001, '(5 + 3)/(5 + 3 + 1 + 1) = 8/10 = 80%.', '80%');
  N('A54', T9, 1, 'Lớp nn.Linear(512, 10) trong PyTorch (có bias) có bao nhiêu tham số?',
    5130, 0.5, '512 × 10 trọng số + 10 bias = 5.130.', '5.130');
  N('A55', T9, 2, 'Ma trận chuyển trạng thái Markov P = [[0,9; 0,1], [0,5; 0,5]] (hàng = trạng thái hiện tại). Hệ bắt đầu ở trạng thái 1. Xác suất ở trạng thái 1 sau **2 bước** là bao nhiêu?',
    0.86, 0.001, 'Sau 1 bước: [0,9; 0,1]. Sau 2 bước: P(1) = 0,9·0,9 + 0,1·0,5 = 0,81 + 0,05 = 0,86.', '0,86');
  N('A56', T9, 1, 'A = [[1, 2], [3, 4]], B = [[5, 6], [7, 8]]. Phần tử ở hàng 1, cột 2 của AB là bao nhiêu?',
    22, 0.01, 'Hàng 1 của A · cột 2 của B = 1·6 + 2·8 = 22.', '22');
  M('A57', T9, 2, 'Phát biểu nào về phép nhân ma trận là **đúng**?',
    ['AB = BA với mọi ma trận vuông', '(AB)ᵀ = BᵀAᵀ', '(AB)⁻¹ = A⁻¹B⁻¹', 'det(A + B) = det(A) + det(B)'], 1,
    'Chuyển vị và nghịch đảo của tích đổi thứ tự: (AB)ᵀ = BᵀAᵀ, (AB)⁻¹ = B⁻¹A⁻¹. Nhân ma trận không giao hoán; định thức không cộng tính.');

  // ---------- Giải tích & tối ưu ----------
  const T10 = 'Đạo hàm & gradient descent';
  N('A58', T10, 1, 'Cho f(x) = x³ − 3x. Tính f\'(2).', 9, 0.001, "f'(x) = 3x² − 3 → f'(2) = 12 − 3 = 9.", '9');
  M('A59', T10, 1, 'Đạo hàm của hàm sigmoid σ(x) tại x = 0 bằng:',
    ['0', '0,25', '0,5', '1'], 1, "σ'(x) = σ(x)(1 − σ(x)). σ(0) = 0,5 → σ'(0) = 0,25 (cũng là giá trị lớn nhất).");
  N('A60', T10, 1, 'Cho f(x) = (3x + 1)². Tính f\'(1) bằng quy tắc chuỗi.', 24, 0.001, "f'(x) = 2(3x + 1)·3 = 6(3x + 1). f'(1) = 24.", '24');
  N('A61', T10, 2, 'Hàm mất mát L(w) = (w − 3)². Bắt đầu từ w = 0, learning rate η = 0,1. Sau **một** bước gradient descent, w bằng bao nhiêu?',
    0.6, 0.001, "L'(w) = 2(w − 3) = −6 tại w = 0. w_mới = 0 − 0,1·(−6) = 0,6.", '0,6');
  M('A62', T10, 1, 'Khi huấn luyện, loss giảm vài bước rồi tăng vọt và thành NaN. Nguyên nhân khả dĩ nhất:',
    ['Learning rate quá lớn', 'Learning rate quá nhỏ', 'Quá ít epoch', 'Dữ liệu quá nhiều'], 0,
    'Bước nhảy quá lớn làm vượt qua cực tiểu, loss phân kỳ rồi tràn số (NaN). Giảm learning rate, dùng gradient clipping.');
  M('A63', T10, 2, 'Gradient của f(x, y) = x²y + y tại điểm (1, 2) là:',
    ['(4, 2)', '(2, 4)', '(4, 1)', '(2, 2)'], 0, '∂f/∂x = 2xy = 4; ∂f/∂y = x² + 1 = 2 → (4, 2).');
  M('A64', T10, 3, 'Với L(w) = 5w², cập nhật gradient descent là w ← (1 − 10η)w. Chọn η = 0,25 thì điều gì xảy ra?',
    ['Hội tụ nhanh về 0', 'Hội tụ chậm', 'Dao động đổi dấu và phân kỳ', 'w không đổi'], 2,
    '1 − 10·0,25 = −1,5, |−1,5| > 1 → w đổi dấu và lớn dần. Điều kiện hội tụ: η < 2/λ = 2/10 = 0,2.');
  M('A65', T10, 1, 'Lợi nhuận theo số lượng x: P(x) = −2x² + 40x − 50. Lợi nhuận lớn nhất đạt tại:',
    ['x = 10', 'x = 20', 'x = 5', 'x = 40'], 0, 'Đỉnh parabol tại x = −b/(2a) = −40/(−4) = 10, khi đó P = 150.');

  const T11 = 'Softmax & cross-entropy';
  N('A66', T11, 2, 'Logits của 3 lớp là [ln 1, ln 2, ln 3]. Xác suất softmax của lớp thứ 3 là bao nhiêu?',
    0.5, 0.001, 'e^(ln k) = k → softmax = [1, 2, 3]/6. Lớp 3: 3/6 = 0,5.', '0,5');
  M('A67', T11, 1, 'Mô hình gán xác suất 0,5 cho nhãn đúng. Cross-entropy loss của mẫu này (log tự nhiên) xấp xỉ:',
    ['0,5', '0,69', '1', '0,31'], 1, 'L = −ln 0,5 = ln 2 ≈ 0,693.');
  M('A68', T11, 1, 'Giảm temperature của softmax/LLM (ví dụ từ 1,0 xuống 0,2) sẽ làm:',
    ['Phân phối phẳng hơn, câu trả lời đa dạng hơn', 'Phân phối nhọn hơn, câu trả lời ổn định, ít ngẫu nhiên hơn',
     'Mô hình nhanh hơn', 'Không thay đổi gì'], 1, 'softmax(z/T): T nhỏ phóng đại chênh lệch logits → xác suất dồn vào token lớn nhất.');
  M('A69', T11, 2, 'Cộng cùng một hằng số 10 vào **tất cả** logits trước softmax thì xác suất đầu ra:',
    ['Không đổi', 'Tăng đều', 'Lớp lớn nhất tăng lên 1', 'Không xác định'], 0,
    'e^(z+10) = e^10·e^z, hệ số e^10 bị triệt tiêu ở tử và mẫu. (Đây cũng là mẹo trừ max để tính ổn định số.)');
})();
