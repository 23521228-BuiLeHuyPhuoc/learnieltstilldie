var QB = window.QB = window.QB || { mcq: [], essays: [], notes: {} };
(function () {
  const M = (id, topic, level, q, options, answer, explain) =>
    QB.mcq.push({ id, module: 'C', topic, level, type: 'mcq', q, options, answer, explain });
  const N = (id, topic, level, q, answer, tol, explain, answerText) =>
    QB.mcq.push({ id, module: 'C', topic, level, type: 'numeric', q, answer, tol, explain, answerText });

  // ---------- Loại bài toán ----------
  const T1 = 'Loại bài toán ML';
  M('C01', T1, 1, 'Dự đoán **giá căn hộ** (đơn vị triệu đồng) từ diện tích, vị trí, số phòng là bài toán:',
    ['Phân loại', 'Hồi quy', 'Phân cụm', 'Học tăng cường'], 1, 'Nhãn là số thực liên tục → hồi quy (supervised).');
  M('C02', T1, 1, 'Chia khách hàng thành các nhóm có hành vi mua sắm giống nhau, **không có nhãn** sẵn. Phương pháp phù hợp:',
    ['Logistic regression', 'Phân cụm như K-means', 'Hồi quy tuyến tính', 'Cây quyết định phân loại'], 1, 'Không nhãn + gom nhóm → học không giám sát (clustering).');
  M('C03', T1, 1, 'Robot học cách đi bằng cách thử sai và nhận **điểm thưởng** khi giữ thăng bằng lâu hơn. Đây là:',
    ['Học có giám sát', 'Học không giám sát', 'Học tăng cường', 'Học bán giám sát'], 2, 'Tín hiệu học là phần thưởng từ môi trường → reinforcement learning.');
  M('C04', T1, 1, 'Mô hình ngôn ngữ lớn được tiền huấn luyện bằng cách **đoán token tiếp theo** trên lượng văn bản khổng lồ không gán nhãn thủ công. Cách học này gọi là:',
    ['Học tăng cường', 'Tự giám sát (self-supervised)', 'Phân cụm', 'Học có giám sát với nhãn do người gán'], 1, 'Nhãn (token kế tiếp) được tạo tự động từ chính dữ liệu.');
  M('C05', T1, 2, 'Kiểm tra số CCCD có đúng 12 chữ số và mã tỉnh hợp lệ không. Giải pháp hợp lý nhất:',
    ['Huấn luyện mô hình deep learning', 'Dùng LLM để đánh giá', 'Viết quy tắc/regex', 'Fine-tune LLM'], 2,
    'Quy tắc rõ ràng, cố định, cần chính xác tuyệt đối → rule-based rẻ, nhanh, giải thích được. Không phải bài toán nào cũng cần AI.');

  // ---------- Overfit, chia dữ liệu, leakage ----------
  const T2 = 'Overfitting & chia dữ liệu';
  M('C06', T2, 1, 'Mô hình đạt accuracy 99% trên tập train nhưng chỉ 70% trên tập validation. Hiện tượng và cách xử lý phù hợp:',
    ['Underfitting — tăng độ phức tạp mô hình', 'Overfitting — thêm dữ liệu, regularization, early stopping', 'Data drift — retrain mỗi ngày', 'Mô hình tốt, triển khai ngay'], 1,
    'Khoảng cách lớn giữa train và validation là dấu hiệu variance cao (overfit).');
  M('C07', T2, 1, 'Mô hình đạt 62% trên train và 60% trên validation, trong khi người làm đạt 95%. Nên làm gì trước tiên?',
    ['Thêm dropout', 'Dùng mô hình mạnh hơn / thêm đặc trưng tốt hơn (đang underfit)', 'Giảm dữ liệu train', 'Tăng regularization L2'], 1,
    'Cả train lẫn validation đều kém → bias cao (underfit). Regularization chỉ làm tệ hơn.');
  M('C08', T2, 2, 'Điểm khác biệt chính giữa regularization L1 và L2:',
    ['L1 làm nhiều trọng số về đúng 0 (chọn đặc trưng); L2 làm trọng số nhỏ đều', 'L2 làm trọng số về đúng 0; L1 làm nhỏ đều', 'L1 chỉ dùng cho mạng nơ-ron', 'Không khác nhau'], 0,
    'Phạt |w| (L1) tạo nghiệm thưa; phạt w² (L2) co trọng số nhưng hiếm khi bằng 0.');
  M('C09', T2, 2, 'Dự báo doanh số theo ngày từ dữ liệu 3 năm. Cách chia train/test đúng:',
    ['Xáo trộn ngẫu nhiên rồi chia 80/20', 'Train trên dữ liệu quá khứ, test trên khoảng thời gian **sau** đó', 'Dùng toàn bộ dữ liệu để train và test', 'Chia theo thứ trong tuần'], 1,
    'Xáo trộn chuỗi thời gian làm mô hình "nhìn thấy tương lai" → đánh giá quá lạc quan.');
  M('C10', T2, 1, 'Dữ liệu chỉ có 2% mẫu dương tính. Khi chia train/test nên dùng:',
    ['Chia theo thứ tự dòng', 'Stratified split để giữ tỉ lệ lớp ở mỗi tập', 'Bỏ bớt mẫu dương tính', 'Chỉ dùng mẫu âm tính để test'], 1,
    'Stratified đảm bảo mỗi tập có khoảng 2% dương tính, tránh tập test thiếu mẫu dương.');
  M('C11', T2, 2, 'Một bạn liên tục chỉnh siêu tham số dựa trên điểm của **tập test** cho tới khi đạt cao nhất. Vấn đề:',
    ['Không vấn đề gì', 'Điểm test bị lạc quan quá mức vì tập test đã "rò" vào quá trình chọn mô hình; nên dùng validation/cross-validation', 'Tập test quá lớn', 'Cần thêm epoch'], 1,
    'Tập test chỉ dùng **một lần** cuối cùng để ước lượng hiệu năng thật.');

  const T3 = 'Rò rỉ dữ liệu';
  M('C12', T3, 2, 'Mô hình dự đoán khách có **hoàn tiền** hay không đạt AUC 0,99 offline nhưng chạy thật rất kém. Một đặc trưng là "ngày xử lý hoàn tiền". Nguyên nhân khả dĩ nhất:',
    ['Mô hình quá đơn giản', 'Rò rỉ dữ liệu: đặc trưng chỉ có **sau** khi biết nhãn', 'Learning rate sai', 'Thiếu GPU'], 1,
    'Đặc trưng chứa thông tin tương lai/chính nhãn → offline đẹp, thực tế không có thông tin này lúc dự đoán.');
  M('C13', T3, 2, 'Bước nào sau đây gây **rò rỉ dữ liệu**?',
    ['Fit StandardScaler trên tập train rồi áp dụng cho test', 'Fit StandardScaler trên **toàn bộ** dữ liệu trước khi chia train/test', 'Dùng Pipeline của scikit-learn trong cross-validation', 'Chia dữ liệu trước rồi mới tiền xử lý'], 1,
    'Thống kê (mean/std) của tập test đã lọt vào quá trình huấn luyện. Luôn chia trước, fit tiền xử lý chỉ trên train.');
  M('C14', T3, 3, 'Dữ liệu ảnh y khoa có nhiều ảnh của cùng một bệnh nhân. Chia ngẫu nhiên theo **ảnh** dẫn tới:',
    ['Không sao cả', 'Cùng một bệnh nhân có ảnh ở cả train và test → điểm test cao giả tạo; nên chia theo bệnh nhân (group split)', 'Mô hình bị underfit', 'Thiếu dữ liệu train'], 1,
    'Mô hình có thể học đặc điểm riêng của bệnh nhân thay vì bệnh. Chia theo nhóm (GroupKFold).');

  // ---------- Metrics ----------
  const T4 = 'Chỉ số đánh giá';
  N('C15', T4, 2, 'Mô hình có TP = 40, FP = 10, FN = 20. Tính F1-score (làm tròn 3 chữ số thập phân).',
    0.7273, 0.003, 'Precision = 40/50 = 0,8. Recall = 40/60 ≈ 0,667. F1 = 2·0,8·0,667/(0,8 + 0,667) ≈ 0,727. (Cách nhanh: F1 = 2TP/(2TP + FP + FN) = 80/110.)', '≈ 0,727');
  M('C16', T4, 1, 'Tập dữ liệu có 99% giao dịch bình thường, 1% gian lận. Mô hình luôn đoán "bình thường" đạt accuracy 99%. Kết luận đúng:',
    ['Mô hình rất tốt', 'Accuracy gây hiểu lầm với dữ liệu mất cân bằng; recall cho lớp gian lận = 0', 'Cần tăng accuracy lên 100%', 'Precision của lớp gian lận = 99%'], 1,
    'Mô hình không bắt được giao dịch gian lận nào. Dùng precision/recall/F1, PR-AUC.');
  M('C17', T4, 1, 'Mô hình sàng lọc ung thư: bỏ sót người bệnh nguy hiểm hơn nhiều so với báo nhầm (người khỏe được mời xét nghiệm thêm). Nên ưu tiên:',
    ['Precision', 'Recall', 'Accuracy', 'Specificity'], 1, 'Recall = TP/(TP + FN): giảm số ca bỏ sót (FN).');
  M('C18', T4, 1, 'Bộ lọc tự động **khoá tài khoản** nghi gian lận. Khoá nhầm khách thật gây thiệt hại lớn. Nên ưu tiên:',
    ['Recall', 'Precision', 'Số lượng tài khoản bị khoá', 'Tốc độ'], 1, 'Precision = TP/(TP + FP): khi báo dương thì phải đúng, giảm FP.');
  M('C19', T4, 2, 'Hạ ngưỡng phân loại từ 0,5 xuống 0,3 thường làm:',
    ['Precision tăng, recall giảm', 'Recall tăng, precision giảm', 'Cả hai đều tăng', 'Không ảnh hưởng'], 1, 'Nhiều mẫu được gán dương hơn → bắt thêm dương thật (recall ↑) nhưng cũng thêm dương giả (precision ↓).');
  M('C20', T4, 1, 'ROC-AUC = 0,5 có nghĩa:',
    ['Mô hình hoàn hảo', 'Mô hình không tốt hơn đoán ngẫu nhiên', 'Mô hình đúng 50% số mẫu dương', 'Precision = 0,5'], 1,
    'AUC là xác suất mô hình xếp một mẫu dương ngẫu nhiên cao hơn một mẫu âm ngẫu nhiên; 0,5 = ngẫu nhiên.');
  M('C21', T4, 2, 'Dự báo thời gian giao hàng, thỉnh thoảng có đơn trễ cực lớn (ngoại lai). So với MAE, RMSE sẽ:',
    ['Nhỏ hơn và ít nhạy với ngoại lai', 'Lớn hơn hoặc bằng và phạt nặng các sai số lớn', 'Luôn bằng MAE', 'Không đo được'], 1, 'RMSE bình phương sai số trước khi lấy trung bình nên sai số lớn bị khuếch đại; RMSE ≥ MAE.');

  // ---------- Thuật toán ----------
  const T5 = 'Thuật toán học máy';
  M('C22', T5, 1, 'Với KNN, đặc trưng "thu nhập" (hàng triệu) và "tuổi" (vài chục). Nếu không chuẩn hoá thì:',
    ['Không ảnh hưởng', 'Khoảng cách bị chi phối bởi thu nhập, tuổi gần như bị bỏ qua', 'Mô hình chạy nhanh hơn', 'KNN tự chuẩn hoá'], 1,
    'KNN dựa trên khoảng cách → đặc trưng có thang lớn lấn át. Cần StandardScaler/MinMaxScaler.');
  M('C23', T5, 2, 'Phát biểu nào về K-means là **đúng**?',
    ['Tự xác định số cụm tối ưu', 'Phải chọn k trước; kết quả nhạy với khởi tạo và thang đo của đặc trưng', 'Cần dữ liệu có nhãn', 'Luôn tìm được nghiệm tối ưu toàn cục'], 1,
    'Chọn k bằng elbow/silhouette, chạy nhiều lần khởi tạo (k-means++), chuẩn hoá dữ liệu.');
  M('C24', T5, 1, 'Giả định "ngây thơ" của Naive Bayes là:',
    ['Các lớp có số mẫu bằng nhau', 'Các đặc trưng độc lập có điều kiện khi biết lớp', 'Dữ liệu tuân theo phân phối chuẩn', 'Không có giá trị thiếu'], 1,
    'P(x₁,…,xₙ | y) = Π P(xᵢ | y). Giả định thường không đúng hoàn toàn nhưng mô hình vẫn hiệu quả, nhất là với văn bản.');
  M('C25', T5, 2, 'Random Forest cải thiện so với một cây quyết định đơn lẻ chủ yếu nhờ:',
    ['Giảm bias bằng cây sâu hơn', 'Giảm variance bằng cách lấy trung bình nhiều cây huấn luyện trên mẫu bootstrap và tập đặc trưng ngẫu nhiên', 'Huấn luyện tuần tự sửa lỗi cây trước', 'Dùng gradient descent'], 1,
    'Bagging + chọn ngẫu nhiên đặc trưng làm các cây ít tương quan → trung bình giảm variance. Huấn luyện tuần tự là boosting.');
  M('C26', T5, 1, 'Logistic regression được dùng chủ yếu cho:',
    ['Hồi quy giá trị liên tục', 'Phân loại (đầu ra là xác suất thuộc lớp)', 'Phân cụm', 'Giảm chiều'], 1, 'Dù tên có "regression", logistic regression xuất ra sigmoid(wx + b) ∈ (0,1) để phân loại.');
  M('C27', T5, 2, 'Hệ gợi ý sản phẩm gặp khó với **người dùng mới** chưa có lịch sử. Đây là vấn đề:',
    ['Overfitting', 'Cold start; xử lý bằng gợi ý theo độ phổ biến, theo nội dung, hoặc hỏi sở thích ban đầu', 'Data leakage', 'Vanishing gradient'], 1,
    'Lọc cộng tác cần dữ liệu tương tác; người/món mới chưa có nên dùng phương án dự phòng.');

  // ---------- Deep learning ----------
  const T6 = 'Deep learning';
  M('C28', T6, 2, 'Vì sao mạng sâu dùng hàm sigmoid ở mọi lớp ẩn thường học rất chậm ở các lớp đầu?',
    ['Sigmoid tính quá chậm', 'Đạo hàm sigmoid ≤ 0,25 nên gradient nhỏ dần khi nhân qua nhiều lớp (vanishing gradient)', 'Sigmoid không khả vi', 'Sigmoid cho đầu ra âm'], 1,
    'Giải pháp: ReLU, khởi tạo tốt, BatchNorm, kết nối tắt (residual).');
  M('C29', T6, 2, 'LSTM khắc phục nhược điểm của RNN truyền thống nhờ:',
    ['Dùng nhiều tham số hơn', 'Cell state và các cổng (quên, vào, ra) giúp gradient truyền qua phép cộng, giữ được phụ thuộc xa', 'Không dùng backpropagation', 'Xử lý song song toàn chuỗi'], 1,
    'RNN bị vanishing gradient qua nhiều bước thời gian. Xử lý song song toàn chuỗi là ưu điểm của Transformer.');
  N('C30', T6, 2, 'Lớp tích chập có kernel 3×3, đầu vào 3 kênh (RGB), 16 bộ lọc, có bias. Số tham số là bao nhiêu?',
    448, 0.5, '(3·3·3 + 1)·16 = 28·16 = 448.', '448');
  N('C31', T6, 2, 'Ảnh vào 32×32, lớp conv kernel 5×5, stride 1, không padding. Kích thước không gian của đầu ra là bao nhiêu (một chiều)?',
    28, 0.01, '(W − K + 2P)/S + 1 = (32 − 5 + 0)/1 + 1 = 28.', '28 (tức 28×28)');
  M('C32', T6, 2, 'Self-attention trong Transformer có chi phí tính toán tỉ lệ với n² (n = độ dài ngữ cảnh). Tăng ngữ cảnh lên gấp 4 thì chi phí attention tăng khoảng:',
    ['4 lần', '8 lần', '16 lần', '2 lần'], 2, '(4n)² = 16n².');
  M('C33', T6, 2, 'Vì sao Transformer cần **positional encoding**?',
    ['Để giảm số tham số', 'Vì self-attention không phân biệt thứ tự token; cần thêm thông tin vị trí', 'Để tăng tốc huấn luyện', 'Để thay thế embedding'], 1,
    'Attention coi đầu vào như một tập hợp; hoán vị token cho cùng kết quả nếu không có vị trí.');
  M('C34', T6, 3, 'Trong Attention(Q,K,V) = softmax(QKᵀ/√d)·V, việc chia cho √d nhằm:',
    ['Chuẩn hoá V', 'Tránh tích vô hướng quá lớn khi d lớn làm softmax bão hoà, gradient rất nhỏ', 'Giảm bộ nhớ', 'Làm attention thưa'], 1,
    'Phương sai của q·k tăng theo d; chia √d giữ thang ổn định.');
  M('C35', T6, 1, 'Chỉ có 2.000 ảnh có nhãn cho bài toán phân loại lỗi sản phẩm. Cách tiếp cận hợp lý nhất:',
    ['Huấn luyện CNN rất sâu từ đầu', 'Transfer learning: dùng mô hình đã huấn luyện sẵn (ví dụ trên ImageNet) và tinh chỉnh, kèm data augmentation', 'Dùng K-means', 'Bỏ bài toán vì thiếu dữ liệu'], 1,
    'Đặc trưng thị giác tổng quát đã học sẵn giúp hội tụ nhanh và ít overfit với dữ liệu nhỏ.');

  const T7 = 'Thị giác máy tính';
  N('C36', T7, 2, 'Hộp dự đoán và hộp thật đều có diện tích 100, phần giao nhau có diện tích 50. IoU bằng bao nhiêu? (làm tròn 2 chữ số)',
    1 / 3, 0.01, 'Hợp = 100 + 100 − 50 = 150. IoU = 50/150 ≈ 0,33.', '≈ 0,33');
  M('C37', T7, 1, 'Bài toán gán nhãn **từng pixel** của ảnh (đường, xe, người) gọi là:',
    ['Phân loại ảnh', 'Phát hiện đối tượng', 'Phân đoạn ngữ nghĩa (semantic segmentation)', 'OCR'], 2,
    'Phân loại: 1 nhãn/ảnh; phát hiện: hộp + nhãn; phân đoạn: nhãn từng pixel.');
  M('C38', T7, 2, 'Tăng cường dữ liệu bằng **lật ngang ảnh** KHÔNG phù hợp với bài toán nào?',
    ['Phân loại chó/mèo', 'Nhận dạng biển báo "cấm rẽ trái"/"cấm rẽ phải"', 'Phát hiện xe trên đường', 'Phân loại hoa'], 1,
    'Lật ngang đổi nghĩa nhãn (trái ↔ phải) → tạo dữ liệu sai nhãn.');
  M('C39', T7, 2, 'Trong phát hiện đối tượng, NMS (Non-Maximum Suppression) dùng để:',
    ['Tăng độ phân giải ảnh', 'Loại bỏ các hộp dự đoán trùng lặp cho cùng một đối tượng, giữ hộp có điểm cao nhất', 'Chuẩn hoá màu', 'Tính mAP'], 1,
    'NMS bỏ các hộp có IoU cao với hộp tốt nhất.');

  // ---------- LLM ----------
  const T8 = 'LLM';
  M('C40', T8, 1, 'Dùng LLM trích xuất thông tin hoá đơn ra JSON, cần kết quả ổn định giữa các lần chạy. Nên đặt temperature:',
    ['Cao (1,2–1,5)', 'Thấp (0–0,2)', 'Bằng 2', 'Không ảnh hưởng'], 1, 'Temperature thấp → ít ngẫu nhiên, phù hợp tác vụ trích xuất/phân loại.');
  M('C41', T8, 2, 'LLM trả về JSON bị cắt giữa chừng, không parse được, dù prompt đúng. Nguyên nhân hay gặp nhất:',
    ['Temperature quá thấp', 'max_tokens quá nhỏ nên đầu ra bị cắt', 'Thiếu GPU', 'Prompt quá ngắn'], 1,
    'Tăng max_tokens, dùng structured output/JSON mode, validate và retry khi lỗi.');
  M('C42', T8, 1, 'Cách nào **giảm** hiện tượng ảo giác (hallucination) của chatbot hỏi đáp chính sách công ty?',
    ['Tăng temperature', 'Dùng RAG đưa tài liệu liên quan vào ngữ cảnh, yêu cầu trích dẫn nguồn, cho phép trả lời "không tìm thấy thông tin"', 'Dùng mô hình nhỏ hơn', 'Bỏ system prompt'], 1,
    'Gắn câu trả lời với nguồn và cho phép từ chối trả lời giúp giảm bịa đặt.');
  M('C43', T8, 2, 'Chatbot nội bộ phải trả lời theo quy định công ty, **tài liệu cập nhật hằng tuần**. Giải pháp phù hợp nhất:',
    ['Fine-tune LLM mỗi tuần', 'RAG: truy hồi tài liệu mới nhất mỗi lần hỏi', 'Prompt dài chứa toàn bộ quy định', 'Huấn luyện LLM từ đầu'], 1,
    'Kiến thức thay đổi thường xuyên → RAG cập nhật bằng cách index lại tài liệu, rẻ và có trích dẫn. Fine-tune phù hợp hơn cho hành vi/văn phong.');
  M('C44', T8, 2, 'Muốn mô hình luôn trả lời theo **văn phong và định dạng** riêng của thương hiệu (rất nhiều ví dụ mẫu), ổn định hơn prompt thông thường. Nên cân nhắc:',
    ['RAG', 'Fine-tune (ví dụ LoRA) trên tập ví dụ mẫu', 'Tăng temperature', 'Dùng hồi quy tuyến tính'], 1,
    'Fine-tune dạy hành vi/phong cách nhất quán; RAG dạy kiến thức.');
  N('C45', T8, 2, 'Áp dụng LoRA với rank r = 8 cho ma trận trọng số 4096 × 4096. Số tham số cần huấn luyện là bao nhiêu?',
    65536, 0.5, 'ΔW = B·A với B: 4096×8, A: 8×4096 → r(d + k) = 8 × 8192 = 65.536 (so với 16,7 triệu tham số gốc, tiết kiệm ~99,6%).', '65.536');
  M('C46', T8, 2, 'Mô hình 7 tỉ tham số lưu ở FP16 (2 byte/tham số) cần khoảng bao nhiêu bộ nhớ chỉ cho trọng số?',
    ['3,5 GB', '7 GB', '14 GB', '28 GB'], 2, '7·10⁹ × 2 byte ≈ 14 GB. INT8 ≈ 7 GB, INT4 ≈ 3,5 GB (chưa tính KV cache).');
  M('C47', T8, 2, 'Lượng tử hoá (quantization) mô hình từ FP16 xuống INT4 mang lại điều gì?',
    ['Tăng độ chính xác', 'Giảm bộ nhớ và thường tăng tốc suy luận, đổi lại có thể giảm chất lượng một chút', 'Tăng số tham số', 'Không thay đổi gì'], 1,
    'Ít bit hơn cho mỗi trọng số → nhỏ hơn ~4 lần, chạy được trên GPU nhỏ; có thể mất chính xác.');
  M('C48', T8, 1, 'Câu nào mô tả đúng **few-shot prompting**?',
    ['Huấn luyện lại mô hình với vài ví dụ', 'Đưa vài ví dụ đầu vào–đầu ra mẫu ngay trong prompt để mô hình bắt chước', 'Hỏi mô hình nhiều lần', 'Giảm số token đầu vào'], 1,
    'Few-shot là học trong ngữ cảnh (in-context learning), không thay đổi trọng số.');
  M('C49', T8, 2, 'Một công ty cần chatbot nội bộ chạy on-premise, chi phí thấp, chỉ trả lời về tài liệu nội bộ. Kiến trúc hợp lý:',
    ['Mô hình lớn nhất có thể qua API công cộng', 'Mô hình ngôn ngữ nhỏ (SLM) kết hợp RAG trên tài liệu nội bộ', 'Huấn luyện LLM từ đầu', 'Chỉ dùng tìm kiếm từ khoá'], 1,
    'SLM + RAG rẻ, nhanh, dữ liệu không rời hệ thống; đủ tốt cho miền hẹp.');

  // ---------- RAG ----------
  const T9 = 'RAG';
  M('C50', T9, 2, 'Hệ thống RAG chia tài liệu thành các đoạn (chunk) rất lớn (5.000 token). Vấn đề dễ gặp:',
    ['Truy hồi chính xác hơn', 'Mỗi chunk chứa nhiều chủ đề nên embedding bị loãng, tốn token và đưa nhiều thông tin nhiễu vào prompt', 'Không có vấn đề', 'Embedding không tạo được'], 1,
    'Chunk vừa phải (vài trăm token, có chồng lấn) cân bằng ngữ cảnh và độ chính xác.');
  M('C51', T9, 2, 'Người dùng hay hỏi theo **mã lỗi** như "ERR-4031", nhưng tìm kiếm vector trả về tài liệu không liên quan. Cải thiện tốt nhất:',
    ['Tăng temperature', 'Hybrid search: kết hợp BM25 (khớp từ khoá chính xác) với tìm kiếm vector', 'Tăng kích thước chunk', 'Đổi sang mô hình lớn hơn'], 1,
    'Embedding ngữ nghĩa kém với chuỗi hiếm/mã định danh; BM25 bắt khớp chính xác. Gộp kết quả bằng RRF.');
  M('C52', T9, 2, 'Đổi sang một embedding model mới cho hệ thống RAG thì cần:',
    ['Không cần làm gì', 'Tạo lại embedding và index lại toàn bộ tài liệu', 'Chỉ embed các câu hỏi mới', 'Chỉ đổi prompt'], 1,
    'Vector của hai mô hình khác nhau không cùng không gian, không so sánh được với nhau.');
  N('C53', T9, 2, 'Với 3 câu hỏi, tài liệu đúng đầu tiên xuất hiện ở vị trí 1, vị trí 2, và không xuất hiện trong top-k. Tính MRR.',
    0.5, 0.001, 'MRR = trung bình 1/vị trí = (1/1 + 1/2 + 0)/3 = 1,5/3 = 0,5.', '0,5');
  M('C54', T9, 1, 'Chỉ số **faithfulness** khi đánh giá RAG đo:',
    ['Tốc độ trả lời', 'Câu trả lời có được hỗ trợ bởi ngữ cảnh truy hồi hay không (không bịa thêm)', 'Số tài liệu truy hồi', 'Độ dài câu trả lời'], 1,
    'Faithfulness/groundedness: mọi nhận định trong câu trả lời đều có căn cứ trong ngữ cảnh.');
  M('C55', T9, 2, 'Vai trò của **reranker** (cross-encoder) trong RAG:',
    ['Sinh câu trả lời', 'Chấm lại mức liên quan của top-k đoạn đã truy hồi để sắp xếp chính xác hơn trước khi đưa vào LLM', 'Tạo embedding cho tài liệu', 'Chia chunk'], 1,
    'Retriever nhanh nhưng thô; reranker chậm hơn nhưng chính xác, chỉ chạy trên vài chục ứng viên.');
  M('C56', T9, 2, 'Chatbot RAG trả lời theo **quy định cũ** dù đã có bản mới trong kho tài liệu. Cách khắc phục hợp lý:',
    ['Tăng max_tokens', 'Gắn metadata phiên bản/ngày hiệu lực và lọc chỉ lấy tài liệu còn hiệu lực; xoá hoặc đánh dấu bản cũ khi index', 'Tăng temperature', 'Fine-tune hằng ngày'], 1,
    'Metadata filter giúp truy hồi đúng phiên bản, đúng phạm vi quyền truy cập.');

  // ---------- Agent ----------
  const T10 = 'AI Agent';
  M('C57', T10, 1, 'Khi LLM dùng "function calling" để tra cứu thời tiết, ai thực sự **chạy** hàm get_weather?',
    ['Chính LLM chạy hàm trong mô hình', 'Ứng dụng của bạn: LLM chỉ sinh tên hàm và tham số, ứng dụng thực thi rồi gửi kết quả lại cho LLM', 'Nhà cung cấp thời tiết tự gọi LLM', 'Trình duyệt người dùng'], 1,
    'LLM chỉ sinh văn bản (JSON mô tả lời gọi). Vì vậy ứng dụng phải kiểm tra tham số và quyền trước khi thực thi.');
  M('C58', T10, 2, 'Agent liên tục gọi lại cùng một tool mà không dừng, tốn chi phí lớn. Biện pháp cần có:',
    ['Tăng temperature', 'Giới hạn số bước/thời gian, phát hiện lặp, dừng và báo lỗi hoặc chuyển cho người xử lý', 'Bỏ hết tool', 'Dùng mô hình lớn hơn là đủ'], 1,
    'Agent phải có giới hạn vòng lặp, ngân sách token, timeout và log để giám sát.');
  M('C59', T10, 2, 'Agent chăm sóc khách hàng có tool "hoàn tiền". Thiết kế an toàn nhất:',
    ['Cho agent hoàn tiền tự do để nhanh', 'Agent đề xuất, con người duyệt với khoản lớn hoặc bất thường; giới hạn hạn mức; kiểm tra tham số; ghi log', 'Không bao giờ dùng agent', 'Cho agent quyền quản trị cơ sở dữ liệu'], 1,
    'Hành động có hậu quả tài chính/không đảo ngược cần human-in-the-loop và quyền tối thiểu.');
  M('C60', T10, 1, 'Vòng lặp ReAct của agent gồm:',
    ['Huấn luyện → kiểm thử → triển khai', 'Suy luận (thought) → hành động (gọi tool) → quan sát kết quả → lặp lại cho tới khi trả lời', 'Embed → truy hồi → sinh', 'Thu thập → gán nhãn → huấn luyện'], 1,
    'ReAct = Reasoning + Acting xen kẽ.');

  // ---------- MLOps ----------
  const T11 = 'Triển khai & MLOps';
  M('C61', T11, 1, '**Shadow deployment** là:',
    ['Triển khai cho 100% người dùng ngay', 'Mô hình mới chạy song song trên traffic thật nhưng kết quả **không** trả cho người dùng, chỉ để so sánh', 'Tắt mô hình cũ', 'Triển khai vào ban đêm'], 1,
    'Shadow giúp đo hiệu năng thật mà không rủi ro cho người dùng; sau đó mới canary.');
  M('C62', T11, 3, 'Canary phục vụ 300 request mà **không có lỗi nào**. Theo "quy tắc số 3", cận trên 95% của tỉ lệ lỗi thật xấp xỉ:',
    ['0%', '1%', '3%', '0,3%'], 1, 'Cận trên ≈ 3/n = 3/300 = 1%. Không thấy lỗi không có nghĩa tỉ lệ lỗi bằng 0.');
  M('C63', T11, 2, 'Phân biệt **data drift** và **concept drift**:',
    ['Hai khái niệm giống nhau', 'Data drift: phân phối đầu vào thay đổi; concept drift: quan hệ giữa đầu vào và nhãn thay đổi', 'Data drift chỉ xảy ra với ảnh', 'Concept drift là lỗi phần cứng'], 1,
    'Ví dụ concept drift: hành vi gian lận đổi chiêu thức nên cùng đặc trưng nhưng ý nghĩa khác.');
  M('C64', T11, 2, 'Mô hình offline rất tốt nhưng production kém. Kiểm tra cho thấy lúc train dùng giá đã chuẩn hoá theo USD, còn lúc chạy truyền giá VND chưa chuẩn hoá. Đây là:',
    ['Concept drift', 'Training–serving skew', 'Overfitting', 'Cold start'], 1, 'Xử lý đặc trưng khác nhau giữa huấn luyện và phục vụ. Dùng chung code/feature store cho cả hai.');
  M('C65', T11, 2, 'Sau khi triển khai, accuracy giảm rõ so với lúc test. Việc nên làm **đầu tiên**:',
    ['Retrain ngay với cùng dữ liệu cũ', 'Thu thập log đầu vào/đầu ra/phản hồi, so sánh phân phối dữ liệu thực tế với dữ liệu train để tìm nguyên nhân', 'Đổi sang mô hình lớn hơn', 'Tắt giám sát'], 1,
    'Chẩn đoán trước khi chữa: drift, skew, lỗi pipeline, nhãn thay đổi…');
  M('C66', T11, 2, 'Dùng LLM làm giám khảo (LLM-as-judge) so sánh hai câu trả lời. Thiên lệch nào hay gặp cần kiểm soát?',
    ['Thích câu trả lời ngắn hơn', 'Thích câu dài hơn, thích phương án ở vị trí đầu, thích câu do chính mô hình đó viết', 'Luôn chấm chính xác như người', 'Không thể chấm tiếng Việt'], 1,
    'Đổi vị trí hai câu và chấm lại, đối chiếu một phần với người chấm, dùng rubric rõ ràng.');
  N('C67', T11, 2, 'Hệ thống nhận trung bình 20 request/giây, mỗi request xử lý trung bình 2 giây. Theo định luật Little, trung bình có bao nhiêu request đang được xử lý đồng thời?',
    40, 0.01, 'L = λ·W = 20 × 2 = 40.', '40');
  M('C68', T11, 1, 'Để có thể **tái lập** chính xác một mô hình đã triển khai 3 tháng trước, cần lưu phiên bản của:',
    ['Chỉ code', 'Code, dữ liệu, cấu hình/siêu tham số, môi trường (thư viện, Docker) và trọng số mô hình', 'Chỉ trọng số', 'Chỉ dữ liệu'], 1,
    'Thiếu bất kỳ thành phần nào cũng có thể khiến kết quả khác đi. Tránh tham chiếu "latest".');

  // ---------- Sản phẩm AI ----------
  const T12 = 'Tư duy sản phẩm AI';
  M('C69', T12, 2, 'Mô hình gợi ý mới tăng AUC offline từ 0,80 lên 0,83. Trước khi kết luận nó tốt hơn cho doanh nghiệp, cần:',
    ['Không cần gì thêm', 'Chạy A/B test đo chỉ số kinh doanh (tỉ lệ click, chuyển đổi, doanh thu) và kiểm tra độ trễ, chi phí', 'Tăng AUC lên 0,9', 'Giảm số người dùng'], 1,
    'Chỉ số offline không đảm bảo tác động online. Cân nhắc cả chi phí – độ trễ – trải nghiệm.');
  M('C70', T12, 2, 'Semantic cache trả lại câu trả lời của "Làm sao để **hủy** đơn hàng?" cho câu hỏi "Làm sao để **không** bị hủy đơn hàng?" do hai câu có embedding rất gần. Bài học:',
    ['Semantic cache luôn an toàn', 'Câu gần nghĩa bề mặt có thể ngược ý; cần ngưỡng chặt, kiểm tra thêm, hoặc chỉ cache với câu hỏi đã chuẩn hoá', 'Nên bỏ hết cache', 'Tăng temperature'], 1,
    'Cache theo ngữ nghĩa có thể "trúng sai". Cân nhắc rủi ro theo từng loại câu hỏi.');
  M('C71', T12, 2, 'Ngân hàng từ chối khoản vay do mô hình chấm điểm. Giải thích nào hữu ích nhất cho **khách hàng**?',
    ['Gửi toàn bộ trọng số mô hình', 'Giải thích phản thực: "Nếu thu nhập hằng tháng cao hơn X hoặc dư nợ thấp hơn Y thì hồ sơ được duyệt", kèm các yếu tố chính', 'Nói "do AI quyết định"', 'Không giải thích'], 1,
    'Giải thích phải phù hợp người nhận và có thể hành động được; đồng thời có kênh khiếu nại.');
  M('C72', T12, 1, 'Theo tư duy "problem-first", khi nhận yêu cầu "làm chatbot AI cho phòng chăm sóc khách hàng", bước đầu tiên nên là:',
    ['Chọn mô hình LLM lớn nhất', 'Làm rõ vấn đề: câu hỏi nào chiếm nhiều thời gian, mục tiêu đo bằng chỉ số gì (thời gian xử lý, tỉ lệ tự giải quyết), dữ liệu sẵn có', 'Fine-tune ngay', 'Mua GPU'], 1,
    'Xác định vấn đề và thước đo thành công trước, rồi mới chọn giải pháp kỹ thuật (có khi chỉ cần FAQ + tìm kiếm).');
})();
