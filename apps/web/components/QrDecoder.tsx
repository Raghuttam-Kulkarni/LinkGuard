'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
} from 'react';

import { decodeQR } from '@/lib/qr';

interface QrDecoderProps {
  onDecoded: (data: string) => void;
}

export function QrDecoder({ onDecoded }: QrDecoderProps) {
  const [isDropActive, setIsDropActive] = useState(false);
  const [preview, setPreview] = useState<{
    url: string;
    width: number;
    height: number;
  } | null>(null);
  const [lastDecoded, setLastDecoded] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const objectUrls = useRef<string[]>([]);

  const decodeImageFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) return;

      const url = URL.createObjectURL(file);
      objectUrls.current.push(url);
      setPreview({ url, width: 0, height: 0 });

      const img = new Image();
      img.onload = () => {
        // HTML5 canvas: render the image and run client-side QR decoding on
        // its pixel data. The image never leaves this tab.
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const result = decodeQR(imageData.data, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        objectUrls.current = objectUrls.current.filter((u) => u !== url);
        if (result?.data) {
          setLastDecoded(result.data);
          onDecoded(result.data);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        objectUrls.current = objectUrls.current.filter((u) => u !== url);
      };
      img.src = url;
    },
    [onDecoded]
  );

  const handleFiles = useCallback(
    (files: FileList | File[]) => {
      for (const file of Array.from(files)) {
        if (file.type.startsWith('image/')) {
          decodeImageFile(file);
          return;
        }
      }
    },
    [decodeImageFile]
  );

  // Show the decoded image on a canvas preview.
  useEffect(() => {
    if (!preview || !previewCanvasRef.current) return;
    const img = new Image();
    img.onload = () => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const scale = Math.min(1, 480 / img.naturalWidth, 360 / img.naturalHeight);
      canvas.width = Math.max(1, img.naturalWidth * scale);
      canvas.height = Math.max(1, img.naturalHeight * scale);
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = preview.url;
  }, [preview]);



  // Keyboard paste: Ctrl+V / Cmd+V an image straight from the clipboard.
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items ?? [];
      const imageItem = Array.from(items).find((item) =>
        item.type.startsWith('image/')
      );
      if (imageItem) {
        const file = imageItem.getAsFile();
        if (file) {
          handleFiles([file]);
          return;
        }
      }
      // Fallback for browsers exposing the modern clipboard API.
      try {
        const clipboardItems = await navigator.clipboard.read();
        for (const item of clipboardItems) {
          for (const type of item.types) {
            if (type.startsWith('image/')) {
              const blob = await item.getType(type);
              handleFiles([
                new File([blob], 'clipboard.png', { type }),
              ]);
              return;
            }
          }
        }
      } catch {
        // Clipboard access unavailable or denied — silently ignored.
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFiles]);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDropActive(true);
  };
  const handleDragLeave = (e: DragEvent<HTMLDivElement>) =>
    setIsDropActive(false);
  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDropActive(false);
      if (e.dataTransfer?.files.length) handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files?.length) handleFiles(e.target.files);
    },
    [handleFiles]
  );

  const handlePasteButton = useCallback(async () => {
    try {
      const clipboardItems = await navigator.clipboard.read();
      for (const item of clipboardItems) {
        for (const type of item.types) {
          if (type.startsWith('image/')) {
            const blob = await item.getType(type);
            handleFiles([
              new File([blob], 'clipboard.png', { type }),
            ]);
            return;
          }
        }
      }
    } catch {
      // Ignored — clipboard access requires a user gesture and permission.
    }
  }, [handleFiles]);

  return (
    <section className="rounded-2xl border border-[#1f293d] bg-[#111827] p-4 shadow-xl shadow-black/10">
      <div className="mb-3">
        <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-100">
          QR Code Decoder
          <span className="ml-auto text-[9px] font-semibold uppercase tracking-wide text-slate-500">
            CLIENT-SIDE ONLY
          </span>
        </h3>
        <p className="text-[11px] leading-relaxed text-slate-400">
          Upload, drag &amp; drop, or paste ({'Ctrl+V'}) a QR image. It is
          decoded on an HTML5 canvas in this tab — no image ever leaves your
          browser.
        </p>
      </div>
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`mt-3 rounded-xl border border-dashed p-5 text-center transition-colors cursor-pointer ${
          isDropActive
            ? 'border-blue-500 bg-blue-500/10'
            : 'border-[#34435a] bg-[#0d1421] hover:bg-[#131b2c]'
        }`}
      >
        <input
          ref={fileInputRef}
          id="qr-file"
          type="file"
          accept="image/*"
          hidden
          onChange={handleInputChange}
        />
        <canvas
          ref={previewCanvasRef}
          className="max-w-[480px] max-h-[360px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shadow-sm mx-auto mb-3"
          style={{ display: preview ? 'block' : 'none' }}
        />
        <div className="flex flex-col items-center gap-3">
          <span className="text-3xl text-slate-500" aria-hidden="true">▦</span>
          <label
            htmlFor="qr-file"
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#34435a] bg-[#1b2638] px-3 py-2 text-[11px] font-semibold text-slate-200 transition hover:bg-[#25334a]"
          >
            Choose Image
          </label>
          <button
            onClick={handlePasteButton}
            className="rounded-lg border border-[#34435a] bg-[#1b2638] px-3 py-2 text-[11px] font-semibold text-slate-300 transition hover:bg-[#25334a]"
            title="Paste image from clipboard"
          >
            Paste from Clipboard
          </button>
          <p className="text-[10px] text-slate-500">Drag &amp; drop an image here</p>
        </div>
      </div>
      {lastDecoded && (
        <div className="mt-4 rounded-lg border border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/20 p-3">
          <p className="text-xs font-semibold text-blue-800 dark:text-blue-400 mb-1">
            QR decoded to URL
          </p>
          <p className="text-xs text-blue-700 dark:text-blue-400 font-mono break-all">
            {lastDecoded}
          </p>
        </div>
      )}
    </section>
  );
}

