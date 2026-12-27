'use client';

import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { decodeQR } from '@/lib/qr';

type DecodeStatus = 'idle' | 'decoding' | 'not-found' | 'decoded' | 'scanned' | 'error';

export function QrDecoder({ onDecoded, pendingFile }: { onDecoded: (data: string) => void; pendingFile?: File | null }) {
  const [isDropActive, setIsDropActive] = useState(false);
  const [status, setStatus] = useState<DecodeStatus>('idle');
  const [decodedUrl, setDecodedUrl] = useState<string | null>(null);
  const [hasPreview, setHasPreview] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const objectUrls = useRef(new Set<string>());
  const decodeRequest = useRef(0);

  useEffect(() => () => {
    objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrls.current.clear();
  }, []);


  const decodeImageFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      setStatus('error');
      setDecodedUrl(null);
      return;
    }
    const requestId = ++decodeRequest.current;
    setStatus('decoding');
    setDecodedUrl(null);
    setHasPreview(false);
    const url = URL.createObjectURL(file);
    objectUrls.current.add(url);
    const releaseUrl = () => {
      URL.revokeObjectURL(url);
      objectUrls.current.delete(url);
    };
    const image = new Image();
    image.onload = () => {
      if (requestId !== decodeRequest.current) { releaseUrl(); return; }
      setHasPreview(true);
      // Yield one frame so assistive technology and the user can see Decoding…
      // before canvas work starts, including for large images.
      window.requestAnimationFrame(() => {
        try {
          const canvas = previewCanvasRef.current;
          if (!canvas) throw new Error('Canvas is unavailable');
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Canvas is unavailable');
          context.drawImage(image, 0, 0);
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
          const result = decodeQR(pixels.data, canvas.width, canvas.height);
          if (requestId !== decodeRequest.current) return;
          if (result?.data) {
            setDecodedUrl(result.data);
            setStatus('decoded');
          } else {
            setStatus('not-found');
          }
        } catch {
          if (requestId === decodeRequest.current) setStatus('error');
        } finally {
          releaseUrl();
        }
      });
    };
    image.onerror = () => {
      releaseUrl();
      if (requestId === decodeRequest.current) setStatus('error');
    };
    image.src = url;
  }, []);

  const handleFiles = useCallback((files: FileList | File[]) => {
    const image = Array.from(files).find((file) => file.type.startsWith('image/'));
    if (image) decodeImageFile(image);
    else {
      setStatus('error');
      setDecodedUrl(null);
    }
  }, [decodeImageFile]);

  useEffect(() => {
    if (pendingFile) decodeImageFile(pendingFile);
  }, [pendingFile, decodeImageFile]);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const imageItem = Array.from(event.clipboardData?.items ?? []).find((item) => item.type.startsWith('image/'));
      const file = imageItem?.getAsFile();
      if (file) handleFiles([file]);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFiles]);

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDropActive(false);
    if (event.dataTransfer.files.length) handleFiles(event.dataTransfer.files);
  };

  const pasteFromClipboard = async () => {
    try {
      const clipboardItems = await navigator.clipboard.read();
      for (const item of clipboardItems) {
        const type = item.types.find((candidate) => candidate.startsWith('image/'));
        if (type) {
          handleFiles([new File([await item.getType(type)], 'clipboard-image', { type })]);
          return;
        }
      }
      setStatus('not-found');
    } catch {
      setStatus('error');
    }
  };

  const statusText: Record<DecodeStatus, string> = {
    idle: 'Drag & drop an image here',
    decoding: 'Decoding…',
    'not-found': 'No QR code found. Try a sharper image with the full code visible.',
    decoded: 'Decoded URL ready to scan',
    scanned: 'Decoded URL sent to local inspection',
    error: 'Could not read this image or clipboard. Try another image.',
  };

  return <section className="theme-card print-hidden rounded-2xl border p-4 shadow-xl shadow-black/10">
    <div className="mb-3">
      <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-100">QR Code Decoder<span className="ml-auto text-[9px] font-semibold uppercase tracking-wide text-slate-500">CLIENT-SIDE ONLY</span></h3>
      <p className="text-[11px] leading-relaxed text-slate-400">Upload, drag &amp; drop, or paste (Ctrl+V) a QR image. It is decoded on an HTML5 canvas in this tab — no image ever leaves your browser.</p>
    </div>
    <div onDragOver={(event) => { event.preventDefault(); setIsDropActive(true); }} onDragLeave={() => setIsDropActive(false)} onDrop={handleDrop} className={`mt-3 rounded-xl border border-dashed p-5 text-center transition-colors ${isDropActive ? 'border-blue-500 bg-blue-500/10' : 'theme-input hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
      <input ref={fileInputRef} id="qr-file" type="file" accept="image/*" className="sr-only" onChange={(event) => { if (event.target.files?.length) handleFiles(event.target.files); event.currentTarget.value = ''; }} />
      <canvas ref={previewCanvasRef} className="mx-auto mb-3 max-h-[240px] max-w-full rounded-lg border border-slate-300 bg-slate-100 shadow-sm dark:border-slate-700 dark:bg-slate-800" style={{ display: hasPreview ? 'block' : 'none' }} aria-label="Local QR image preview" />
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => fileInputRef.current?.click()} className="theme-button theme-hover rounded-lg border px-3 py-2 text-[11px] font-semibold transition">Choose Image</button>
        <button type="button" onClick={() => void pasteFromClipboard()} className="theme-button theme-hover rounded-lg border px-3 py-2 text-[11px] font-semibold transition">Paste from Clipboard</button>
      </div>
      <p role="status" aria-live="polite" className={`mt-3 text-[10px] ${status === 'not-found' || status === 'error' ? 'text-amber-700 dark:text-amber-300' : 'text-slate-500'}`}>{statusText[status]}</p>
    </div>
    {decodedUrl && <div className="theme-alert-safe mt-3 rounded-lg border p-3">
      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Decoded URL ready to scan</p>
      <p className="mt-1 break-all font-mono text-[11px] text-slate-700 dark:text-slate-300">{decodedUrl}</p>
      <button type="button" disabled={status === 'scanned'} onClick={() => { onDecoded(decodedUrl); setStatus('scanned'); }} className="mt-2 rounded-md bg-blue-600 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-blue-500 disabled:cursor-default disabled:bg-emerald-700">{status === 'scanned' ? 'Scanned' : 'Scan decoded URL'}</button>
    </div>}
  </section>;
}
