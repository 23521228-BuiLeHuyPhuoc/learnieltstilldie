# Tiến trình đọc tiếng Anh bằng Kokoro (sherpa-onnx), do server/tts.js chạy và giữ sống.
# Chạy: <venv>\Scripts\python.exe -I tts_kokoro.py <thư mục model> <số luồng>
# Nhận mỗi dòng stdin một JSON: {"id": n, "sid": số giọng, "speed": 1.0, "silence": 0.2, "sentences": [["ɡ","ˈ","ʊ","d"], ...], "out": "đường dẫn .wav"}
#   silence: sherpa-onnx nhân mọi khoảng lặng dài với số này. Mặc định của nó là 0.2 (co còn một phần năm); 1.0 là giữ chỗ ngắt tự nhiên của giọng.
#   (âm vị do server/tts-g2p.js soạn sẵn, không đưa chữ thô cho model vì sherpa-onnx bỏ qua từ không có trong từ điển)
# Trả mỗi dòng stdout một JSON: {"id": n, "ok": true, "dur": giây âm thanh, "ms": thời gian soạn} hoặc {"id": n, "ok": false, "error": "..."}
# Dòng đầu tiên khi nạp xong model: {"ready": true, "sampleRate": 24000, "speakers": 54}
import json
import os
import sys
import time


def main():
    sys.stdin.reconfigure(encoding='utf-8')
    sys.stdout.reconfigure(encoding='utf-8')
    if len(sys.argv) < 2:
        print(json.dumps({'ready': False, 'error': 'Thiếu thư mục model'}), flush=True)
        return
    d = sys.argv[1]
    threads = int(sys.argv[2]) if len(sys.argv) > 2 else 4
    try:
        import sherpa_onnx
        cfg = sherpa_onnx.OfflineTtsConfig(
            model=sherpa_onnx.OfflineTtsModelConfig(
                kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
                    model=os.path.join(d, 'model.onnx'), voices=os.path.join(d, 'voices.bin'),
                    tokens=os.path.join(d, 'tokens.txt'), lexicon=os.path.join(d, 'lexicon-us-en.txt'),
                    data_dir=os.path.join(d, 'espeak-ng-data')),
                num_threads=threads, debug=False, provider='cpu'),
            max_num_sentences=1)
        tts = sherpa_onnx.OfflineTts(cfg)
    except Exception as e:  # thiếu thư viện hoặc model hỏng
        print(json.dumps({'ready': False, 'error': str(e)[:500]}, ensure_ascii=False), flush=True)
        return
    print(json.dumps({'ready': True, 'sampleRate': tts.sample_rate, 'speakers': tts.num_speakers}), flush=True)
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        rid = None
        try:
            req = json.loads(line)
            rid = req.get('id')
            sents = [[str(x) for x in s] for s in req.get('sentences') or [] if s]
            out = str(req.get('out') or '')
            if not sents or not out:
                raise ValueError('Thiếu âm vị hoặc chỗ lưu')
            sid = int(req.get('sid') or 0)
            if sid < 0 or sid >= tts.num_speakers:
                raise ValueError('Không có giọng số %d' % sid)
            g = sherpa_onnx.GenerationConfig()
            g.sid = sid
            g.speed = max(0.5, min(2.0, float(req.get('speed') or 1.0)))
            g.silence_scale = max(0.0, min(2.0, float(req.get('silence', 0.2))))
            g.tokens = sents
            t0 = time.time()
            a = tts.generate('', g)
            if not len(a.samples):
                raise ValueError('Model không ra âm thanh')
            sherpa_onnx.write_wave(out, a.samples, a.sample_rate)
            print(json.dumps({'id': rid, 'ok': True, 'dur': round(len(a.samples) / a.sample_rate, 3), 'ms': int((time.time() - t0) * 1000)}), flush=True)
        except Exception as e:
            print(json.dumps({'id': rid, 'ok': False, 'error': str(e)[:300]}, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    main()
