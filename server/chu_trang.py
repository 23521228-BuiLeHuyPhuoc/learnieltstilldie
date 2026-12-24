# Lấy chữ của từng trang PDF (học từ trước khi làm bài). Trang ít chữ là trang scan: dựng ảnh PNG để máy nhận chữ sau.
# python chu_trang.py <nguồn.pdf> <từ trang> <đến trang> <thư mục ảnh>   (trang đếm từ 1, gồm cả hai đầu)
# In JSON: { "n": số trang của file, "trang": { "16": { "t": chữ, "a": "p0016.png" hoặc "" } } }
import json
import os
import re
import sys

IT_CHU = 40          # dưới số chữ này thì coi là ảnh scan (có bản scan chỉ mang lớp chữ của người đóng dấu)
CANH_MAX = 2500      # cạnh dài nhất của ảnh, để bộ nhận chữ của Windows nhận được

def main():
    if len(sys.argv) != 5:
        print('sai tham số', file=sys.stderr)
        return 2
    try:
        import fitz
        fitz.TOOLS.mupdf_display_errors(False)
    except Exception:
        print('thiếu PyMuPDF (pip install pymupdf)', file=sys.stderr)
        return 3
    src, a, b, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    doc = fitz.open(src)
    n = doc.page_count
    a = max(1, a)
    b = min(n, b)
    trang = {}
    for i in range(a, b + 1):
        p = doc[i - 1]
        t = p.get_text()
        anh = ''
        if len(re.findall(r'[A-Za-z]{2,}', t)) < IT_CHU:
            z = min(200 / 72.0, CANH_MAX / max(1.0, p.rect.width, p.rect.height))
            anh = 'p%04d.png' % i
            p.get_pixmap(matrix=fitz.Matrix(z, z), colorspace=fitz.csGRAY, alpha=False).save(os.path.join(out, anh))
        trang[str(i)] = {'t': t, 'a': anh}
    sys.stdout.buffer.write(json.dumps({'n': n, 'trang': trang}, ensure_ascii=False).encode('utf-8'))
    return 0

if __name__ == '__main__':
    sys.exit(main())
