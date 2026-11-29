/**
 * Renders a print-ready PNG card (clinic name + crisp QR code + CTA + URL)
 * from an existing QRCodeSVG element and triggers a browser file download.
 */
function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];

  const lines: string[] = [];
  let current = words[0] ?? "";

  for (let i = 1; i < words.length; i += 1) {
    const word = words[i] ?? "";
    const candidate = `${current} ${word}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        const remaining = words.slice(i).join(" ");
        let clipped = remaining;
        while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1).trimEnd();
        }
        lines.push(clipped === remaining ? clipped : `${clipped}…`);
        return lines;
      }
    }
  }

  lines.push(current);
  return lines;
}

export async function downloadBookingQrPng({
  svgElement,
  clinicName,
  ctaText,
  displayUrl,
  fileName,
}: {
  svgElement: SVGSVGElement;
  clinicName: string;
  ctaText: string;
  displayUrl: string;
  fileName: string;
}): Promise<void> {
  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(svgElement);
  const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(svgBlob);

  try {
    const qrImage = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to render QR image"));
      img.src = objectUrl;
    });

    const width = 720;
    const height = 920;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");

    // White card background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    // Subtle outer border
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, width - 48, height - 48);

    // Clinic name header
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.font = "600 32px system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    const nameLines = wrapCanvasText(ctx, clinicName, width - 112, 2);
    let y = 64;
    for (const line of nameLines) {
      ctx.fillText(line, width / 2, y);
      y += 42;
    }

    // QR code container
    const qrSize = 440;
    const qrX = (width - qrSize) / 2;
    const qrY = Math.max(176, y + 24);
    const framePad = 24;

    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.strokeRect(qrX - framePad, qrY - framePad, qrSize + framePad * 2, qrSize + framePad * 2);

    ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);

    // Primary CTA
    const ctaTop = qrY + qrSize + framePad + 36;
    ctx.fillStyle = "#0f172a";
    ctx.font = "600 24px system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    const ctaLines = wrapCanvasText(ctx, ctaText, width - 112, 2);
    let ctaY = ctaTop;
    for (const line of ctaLines) {
      ctx.fillText(line, width / 2, ctaY);
      ctaY += 34;
    }

    // Booking URL footer
    ctx.fillStyle = "#475569";
    ctx.font = "500 18px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
    const urlLines = wrapCanvasText(ctx, displayUrl, width - 112, 1);
    if (urlLines[0]) {
      ctx.fillText(urlLines[0], width / 2, Math.min(height - 76, ctaY + 18));
    }

    const pngUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = `${fileName}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
