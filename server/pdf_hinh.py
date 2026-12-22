# Cắt hình (bản đồ, sơ đồ, biểu đồ, bảng) từ trang PDF sách ra một ảnh JPEG. Dùng PyMuPDF có sẵn trên máy.
# python pdf_hinh.py <nguồn.pdf> <đích.jpg> <bề ngang cả trang, px> <trang:trái:trên:phải:dưới> [khung nữa...]
# Trang đếm từ 1; bốn số sau là phần trăm trang như mắt nhìn thấy (trang xoay vẫn đúng). Nhiều khung thì xếp dọc.
import sys

GAP = 24

def main():
    if len(sys.argv) < 5:
        print('sai tham số', file=sys.stderr)
        return 2
    try:
        import fitz
    except Exception:
        print('thiếu PyMuPDF (pip install pymupdf)', file=sys.stderr)
        return 3
    src, dst, width = sys.argv[1], sys.argv[2], int(sys.argv[3])
    doc = fitz.open(src)
    pics = []
    for arg in sys.argv[4:]:
        no, x0, y0, x1, y1 = [float(v) for v in arg.split(':')]
        no = int(no)
        if no < 1 or no > doc.page_count:
            print('file chỉ có %d trang' % doc.page_count, file=sys.stderr)
            return 4
        page = doc[no - 1]
        r = page.rect
        clip = fitz.Rect(r.x0 + r.width * x0 / 100, r.y0 + r.height * y0 / 100, r.x0 + r.width * x1 / 100, r.y0 + r.height * y1 / 100)
        zoom = width / r.width
        pics.append(page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), clip=clip, colorspace=fitz.csRGB, alpha=False))
    if len(pics) == 1:
        out = pics[0]
    else:
        w = max(p.width for p in pics)
        h = sum(p.height for p in pics) + GAP * (len(pics) - 1)
        out = fitz.Pixmap(fitz.csRGB, fitz.IRect(0, 0, w, h), False)
        out.clear_with(255)
        y = 0
        for p in pics:
            p.set_origin((w - p.width) // 2, y)
            out.copy(p, p.irect)
            y += p.height + GAP
    out.save(dst, output='jpg', jpg_quality=82)
    print('%d %d' % (out.width, out.height))
    return 0

if __name__ == '__main__':
    sys.exit(main())
