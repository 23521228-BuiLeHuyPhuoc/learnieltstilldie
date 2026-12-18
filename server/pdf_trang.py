# Cắt một đoạn trang của file PDF ra file mới (để AI đọc sách scan quá lớn). Dùng PyMuPDF có sẵn trên máy.
# python pdf_trang.py <nguồn.pdf> <đích.pdf> <từ trang> <đến trang>   (trang đếm từ 1, gồm cả hai đầu)
import sys

def main():
    if len(sys.argv) != 5:
        print('sai tham số', file=sys.stderr)
        return 2
    try:
        import fitz
    except Exception:
        print('thiếu PyMuPDF (pip install pymupdf)', file=sys.stderr)
        return 3
    src, dst = sys.argv[1], sys.argv[2]
    a, b = int(sys.argv[3]), int(sys.argv[4])
    doc = fitz.open(src)
    n = doc.page_count
    a = max(1, min(n, a))
    b = max(a, min(n, b))
    out = fitz.open()
    out.insert_pdf(doc, from_page=a - 1, to_page=b - 1)
    out.save(dst, garbage=3, deflate=True)
    print('%d %d %d' % (a, b, n))
    return 0

if __name__ == '__main__':
    sys.exit(main())
