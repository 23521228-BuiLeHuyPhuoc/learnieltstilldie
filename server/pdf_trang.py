# Cắt một đoạn trang của file PDF ra file mới (để AI đọc sách scan quá lớn). Dùng PyMuPDF có sẵn trên máy.
# python pdf_trang.py <nguồn.pdf> <đích.pdf> <từ trang> <đến trang>   (trang đếm từ 1, gồm cả hai đầu)
# python pdf_trang.py --ghep <đích.pdf> <nguồn.pdf> <từ> <đến> [<nguồn.pdf> <từ> <đến> ...]   (nối nhiều đoạn, có thể khác file)
# python pdf_trang.py --xem <nguồn.pdf>   (in số trang và trang đầu tiên in lời thoại hoặc đáp án, 0 là không có)
import re
import sys

MOC_DAP_AN = re.compile(r'(?im)^\s*(answers?|answer key)\s*:?\s*$|^\s*(tapescript|transcript)\b.*$')

def ghep(argv):
    import fitz
    out = fitz.open()
    dst, rest = argv[0], argv[1:]
    if not rest or len(rest) % 3:
        print('sai tham số', file=sys.stderr)
        return 2
    docs, dem = {}, []
    for i in range(0, len(rest), 3):
        src, a, b = rest[i], int(rest[i + 1]), int(rest[i + 2])
        doc = docs.get(src) or docs.setdefault(src, fitz.open(src))
        n = doc.page_count
        a = max(1, min(n, a))
        b = max(a, min(n, b))
        out.insert_pdf(doc, from_page=a - 1, to_page=b - 1)
        dem.append(str(b - a + 1))
    out.save(dst, garbage=3, deflate=True)
    print(' '.join(dem))
    return 0

def xem(src):
    import fitz
    doc = fitz.open(src)
    moc = next((i + 1 for i in range(1, doc.page_count) if MOC_DAP_AN.search(doc[i].get_text())), 0)
    print('%d %d' % (doc.page_count, moc))
    return 0

def main():
    if len(sys.argv) > 2 and sys.argv[1] in ('--ghep', '--xem'):
        try:
            import fitz
            fitz.TOOLS.mupdf_display_errors(False)
        except Exception:
            print('thiếu PyMuPDF (pip install pymupdf)', file=sys.stderr)
            return 3
        return ghep(sys.argv[2:]) if sys.argv[1] == '--ghep' else xem(sys.argv[2])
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
