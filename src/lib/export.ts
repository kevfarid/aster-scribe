"use client";

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function standaloneHtml(title: string, bodyHtml: string, footer: string) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;max-width:720px;margin:40px auto;padding:0 24px;color:#1a1a1a;line-height:1.55;font-size:14px}
h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:22px 0 6px}h3{font-size:14px;margin:16px 0 4px}
ul,ol{padding-left:22px}p{margin:6px 0}.meta{color:#666;font-size:12px;margin-bottom:20px}.footer{margin-top:32px;color:#777;font-size:11px;border-top:1px solid #ddd;padding-top:8px}
</style></head><body><h1>${escapeHtml(title)}</h1>${bodyHtml}<div class="footer">${escapeHtml(footer)}</div></body></html>`;
}

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const slug = (s: string) => s.replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "document";

export async function copyRich(html: string, text: string) {
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      }),
    ]);
  } else {
    await navigator.clipboard.writeText(text);
  }
}

export function downloadHtml(title: string, html: string, footer: string) {
  download(`${slug(title)}.html`, standaloneHtml(title, html, footer), "text/html");
}

export function downloadText(title: string, text: string) {
  download(`${slug(title)}.txt`, `${title}\n\n${text}\n`, "text/plain");
}

/** Word opens HTML saved with a .doc extension, which keeps headings and lists. */
export function downloadWord(title: string, html: string, footer: string) {
  download(`${slug(title)}.doc`, standaloneHtml(title, html, footer), "application/msword");
}

export function printDocument(title: string, html: string, footer: string) {
  const w = window.open("", "_blank", "noopener=no,width=900,height=1000");
  if (!w) return;
  w.document.write(standaloneHtml(title, html, footer));
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
}
