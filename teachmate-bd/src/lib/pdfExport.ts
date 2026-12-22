export interface PdfExportOptions {
  filename: string;
  orientation?: 'portrait' | 'landscape';
  marginMm?: number;
}

const A4_PORTRAIT_PX = 794;
const A4_LANDSCAPE_PX = 1123;

export function sanitizePdfFilename(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return (cleaned || 'teachmate-document') + '.pdf';
}

export async function downloadElementAsPdf(
  element: HTMLElement,
  { filename, orientation = 'portrait', marginMm = 8 }: PdfExportOptions
): Promise<void> {
  // Dynamically load heavy PDF libraries only when the user actually downloads a PDF
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas-pro'),
    import('jspdf'),
  ]);

  if (document.fonts && typeof document.fonts.ready?.then === 'function') {
    await document.fonts.ready;
  }

  // Clone into an unscaled, isolated light-mode A4 container off-screen so
  // mobile viewport zoom/transform or dark mode can never clip or bleed into the PDF
  const targetWidthPx =
    orientation === 'landscape' ? A4_LANDSCAPE_PX : A4_PORTRAIT_PX;

  const sandbox = document.createElement('div');
  sandbox.setAttribute('aria-hidden', 'true');
  sandbox.style.position = 'fixed';
  sandbox.style.left = '-99999px';
  sandbox.style.top = '0';
  sandbox.style.width = `${targetWidthPx}px`;
  sandbox.style.backgroundColor = '#ffffff';
  sandbox.style.color = '#0f172a';
  sandbox.style.colorScheme = 'light';
  sandbox.style.zIndex = '-1';
  sandbox.style.pointerEvents = 'none';

  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.transform = 'none';
  clone.style.width = `${targetWidthPx}px`;
  clone.style.minWidth = `${targetWidthPx}px`;
  clone.style.maxWidth = `${targetWidthPx}px`;
  clone.style.margin = '0';
  clone.style.boxShadow = 'none';
  clone.style.backgroundColor = '#ffffff';
  clone.style.color = '#0f172a';
  clone.style.colorScheme = 'light';
  clone.style.boxSizing = 'border-box';
  clone.classList.remove('dark');

  sandbox.appendChild(clone);
  document.body.appendChild(sandbox);

  try {
    // Wait two frames for cloned layout & fonts to settle
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );

    const captureWidth = Math.max(targetWidthPx, clone.scrollWidth);
    const captureHeight = Math.max(clone.offsetHeight, clone.scrollHeight);

    const canvas = await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      logging: false,
      width: captureWidth,
      height: captureHeight,
      windowWidth: captureWidth,
      windowHeight: captureHeight,
    });

    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidthMm = pdf.internal.pageSize.getWidth();
    const pageHeightMm = pdf.internal.pageSize.getHeight();
    const contentWidthMm = pageWidthMm - marginMm * 2;
    const contentHeightMm = pageHeightMm - marginMm * 2;

    const pxPerMm = canvas.width / contentWidthMm;
    const sliceHeightPx = Math.floor(contentHeightMm * pxPerMm);

    if (canvas.height <= sliceHeightPx + 4) {
      const imgHeightMm = canvas.height / pxPerMm;
      const imgData = canvas.toDataURL('image/jpeg', 0.94);
      pdf.addImage(
        imgData,
        'JPEG',
        marginMm,
        marginMm,
        contentWidthMm,
        imgHeightMm,
        undefined,
        'FAST'
      );
    } else {
      let offsetY = 0;
      let pageIndex = 0;
      const pageCanvas = document.createElement('canvas');
      const ctx = pageCanvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context is unavailable.');

      while (offsetY < canvas.height) {
        const currentSlicePx = Math.min(sliceHeightPx, canvas.height - offsetY);
        pageCanvas.width = canvas.width;
        pageCanvas.height = currentSlicePx;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(
          canvas,
          0,
          offsetY,
          canvas.width,
          currentSlicePx,
          0,
          0,
          canvas.width,
          currentSlicePx
        );

        if (pageIndex > 0) pdf.addPage('a4', orientation);
        const imgHeightMm = currentSlicePx / pxPerMm;
        const pageImg = pageCanvas.toDataURL('image/jpeg', 0.94);
        pdf.addImage(
          pageImg,
          'JPEG',
          marginMm,
          marginMm,
          contentWidthMm,
          imgHeightMm,
          undefined,
          'FAST'
        );

        offsetY += currentSlicePx;
        pageIndex++;
      }
    }

    pdf.save(filename.endsWith('.pdf') ? filename : sanitizePdfFilename(filename));
  } finally {
    sandbox.remove();
  }
}
