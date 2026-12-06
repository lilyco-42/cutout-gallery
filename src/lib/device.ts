interface NavigatorUAData {
  platform?: string;
  mobile?: boolean;
  getHighEntropyValues?: (
    hints: string[],
  ) => Promise<{ model?: string; platform?: string; architecture?: string }>;
}

export async function detectBrowserDevice(): Promise<string> {
  const nav = navigator as Navigator & { userAgentData?: NavigatorUAData };
  const cores = navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency}C` : "";

  try {
    if (nav.userAgentData?.getHighEntropyValues) {
      const high = await nav.userAgentData.getHighEntropyValues([
        "model",
        "platform",
        "architecture",
      ]);
      const model = (high.model || "").trim();
      const plat = (high.platform || nav.userAgentData.platform || "").trim();
      const arch = (high.architecture || "").trim();
      if (model) {
        return [model, plat, arch].filter(Boolean).join(" · ").slice(0, 80);
      }
      if (plat) {
        return [plat, arch, cores].filter(Boolean).join(" · ").slice(0, 80);
      }
    }
  } catch {
    // ignore permission / unsupported errors
  }

  const ua = navigator.userAgent || "";
  const androidMatch = ua.match(/Android\s+[^;)]*;\s*([^;)]+?)(?:\s+Build\/|[;)])/i);
  if (androidMatch && androidMatch[1] && androidMatch[1].trim().toLowerCase() !== "k") {
    return `${androidMatch[1].trim()} (Android)`.slice(0, 80);
  }
  if (/iPhone/i.test(ua)) return "iPhone (iOS)";
  if (/iPad/i.test(ua)) return "iPad (iPadOS)";
  if (/Macintosh|Mac OS X/i.test(ua)) return `macOS${cores ? ` · ${cores}` : ""}`;
  if (/Windows NT/i.test(ua)) return `Windows${cores ? ` · ${cores}` : ""}`;
  if (/Linux/i.test(ua)) return `Linux${cores ? ` · ${cores}` : ""}`;
  return "Web Browser";
}

export function compressImageToWebp(
  file: File,
  maxSide = 1400,
  quality = 0.86,
): Promise<{ dataUrl: string; resolution: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("读取图片失败"));
    reader.onload = () => {
      const rawUrl = String(reader.result || "");
      const img = new Image();
      img.onerror = () => resolve({ dataUrl: rawUrl, resolution: "1024×1024" });
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const scale = Math.max(w, h) > maxSide ? maxSide / Math.max(w, h) : 1;
        const nw = Math.max(1, Math.round(w * scale));
        const nh = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement("canvas");
        canvas.width = nw;
        canvas.height = nh;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ dataUrl: rawUrl, resolution: `${w}×${h}` });
          return;
        }
        ctx.drawImage(img, 0, 0, nw, nh);
        const webpUrl = canvas.toDataURL("image/webp", quality);
        const finalUrl = webpUrl.startsWith("data:image/webp") ? webpUrl : rawUrl;
        resolve({ dataUrl: finalUrl, resolution: `${nw}×${nh}` });
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}
