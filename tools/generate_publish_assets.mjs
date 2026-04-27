import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ICON_DIR = path.join(ROOT, "assets", "icons");
const STORE_DIR = path.join(ROOT, "store-assets");

const PALETTE = {
  cream: [244, 239, 228, 255],
  creamDeep: [231, 220, 198, 255],
  panel: [255, 251, 243, 245],
  panelSolid: [255, 248, 236, 255],
  text: [31, 23, 17, 255],
  muted: [103, 89, 77, 255],
  border: [91, 61, 45, 42],
  green: [31, 95, 82, 255],
  greenDark: [19, 68, 57, 255],
  greenSoft: [61, 125, 111, 255],
  red: [163, 54, 36, 255],
  redDark: [123, 36, 23, 255],
  sand: [188, 175, 158, 255],
  white: [255, 255, 255, 255],
  clear: [0, 0, 0, 0],
  shadow: [36, 23, 14, 36],
  shadowStrong: [36, 23, 14, 60],
  gold: [216, 186, 120, 255],
};

const FONT = {
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00001", "00001", "00001", "00001", "10001", "10001", "01110"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  0: ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  2: ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  3: ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  4: ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  5: ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
  6: ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  7: ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  8: ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  9: ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00110", "00110"],
  ":": ["00000", "00110", "00110", "00000", "00110", "00110", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00100", "01000", "10000", "00000", "00000"],
};

const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[i] = c >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = crcTable[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

class Surface {
  constructor(width, height, background = PALETTE.clear) {
    this.width = width;
    this.height = height;
    this.pixels = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        this.setPixel(x, y, background);
      }
    }
  }

  index(x, y) {
    return (y * this.width + x) * 4;
  }

  setPixel(x, y, color) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) {
      return;
    }
    const i = this.index(x, y);
    this.pixels[i] = color[0];
    this.pixels[i + 1] = color[1];
    this.pixels[i + 2] = color[2];
    this.pixels[i + 3] = color[3];
  }

  blendPixel(x, y, color) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) {
      return;
    }
    const i = this.index(x, y);
    const dstA = this.pixels[i + 3] / 255;
    const srcA = color[3] / 255;
    const outA = srcA + dstA * (1 - srcA);
    if (outA <= 0) {
      return;
    }
    this.pixels[i] = Math.round((color[0] * srcA + this.pixels[i] * dstA * (1 - srcA)) / outA);
    this.pixels[i + 1] = Math.round((color[1] * srcA + this.pixels[i + 1] * dstA * (1 - srcA)) / outA);
    this.pixels[i + 2] = Math.round((color[2] * srcA + this.pixels[i + 2] * dstA * (1 - srcA)) / outA);
    this.pixels[i + 3] = Math.round(outA * 255);
  }
}

function writePng(surface, filename) {
  ensureDir(path.dirname(filename));
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(surface.width, 0);
  ihdr.writeUInt32BE(surface.height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = Buffer.alloc((surface.width * 4 + 1) * surface.height);
  for (let y = 0; y < surface.height; y += 1) {
    const rowOffset = y * (surface.width * 4 + 1);
    raw[rowOffset] = 0;
    raw.set(surface.pixels.subarray(y * surface.width * 4, (y + 1) * surface.width * 4), rowOffset + 1);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  const file = Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filename, file);
}

function rgba(r, g, b, a = 255) {
  return [r, g, b, a];
}

function withAlpha(color, alpha) {
  return [color[0], color[1], color[2], alpha];
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(a, b, t) {
  return rgba(
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
    Math.round(lerp(a[3], b[3], t)),
  );
}

function fillRect(surface, x, y, w, h, color) {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(surface.width, Math.ceil(x + w));
  const y1 = Math.min(surface.height, Math.ceil(y + h));
  for (let py = y0; py < y1; py += 1) {
    for (let px = x0; px < x1; px += 1) {
      surface.blendPixel(px, py, color);
    }
  }
}

function fillVerticalGradient(surface, topColor, bottomColor) {
  for (let y = 0; y < surface.height; y += 1) {
    const t = surface.height <= 1 ? 0 : y / (surface.height - 1);
    fillRect(surface, 0, y, surface.width, 1, lerpColor(topColor, bottomColor, t));
  }
}

function fillRoundedRect(surface, x, y, w, h, radius, color) {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.ceil(x + w);
  const y1 = Math.ceil(y + h);
  for (let py = y0; py < y1; py += 1) {
    for (let px = x0; px < x1; px += 1) {
      const dx = px < x + r ? x + r - px - 0.5 : px >= x + w - r ? px - (x + w - r) + 0.5 : 0;
      const dy = py < y + r ? y + r - py - 0.5 : py >= y + h - r ? py - (y + h - r) + 0.5 : 0;
      if (dx * dx + dy * dy <= r * r) {
        surface.blendPixel(px, py, color);
      }
    }
  }
}

function fillCircle(surface, cx, cy, radius, color) {
  const r2 = radius * radius;
  const x0 = Math.floor(cx - radius);
  const y0 = Math.floor(cy - radius);
  const x1 = Math.ceil(cx + radius);
  const y1 = Math.ceil(cy + radius);
  for (let py = y0; py <= y1; py += 1) {
    for (let px = x0; px <= x1; px += 1) {
      const dx = px - cx;
      const dy = py - cy;
      if (dx * dx + dy * dy <= r2) {
        surface.blendPixel(px, py, color);
      }
    }
  }
}

function fillEllipse(surface, cx, cy, rx, ry, color) {
  const x0 = Math.floor(cx - rx);
  const y0 = Math.floor(cy - ry);
  const x1 = Math.ceil(cx + rx);
  const y1 = Math.ceil(cy + ry);
  for (let py = y0; py <= y1; py += 1) {
    for (let px = x0; px <= x1; px += 1) {
      const dx = (px - cx) / rx;
      const dy = (py - cy) / ry;
      if (dx * dx + dy * dy <= 1) {
        surface.blendPixel(px, py, color);
      }
    }
  }
}

function distanceToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) {
    return Math.hypot(px - x1, py - y1);
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  const sx = x1 + t * dx;
  const sy = y1 + t * dy;
  return Math.hypot(px - sx, py - sy);
}

function drawLine(surface, x1, y1, x2, y2, thickness, color) {
  const half = thickness / 2;
  const minX = Math.floor(Math.min(x1, x2) - half - 1);
  const maxX = Math.ceil(Math.max(x1, x2) + half + 1);
  const minY = Math.floor(Math.min(y1, y2) - half - 1);
  const maxY = Math.ceil(Math.max(y1, y2) + half + 1);
  for (let py = minY; py <= maxY; py += 1) {
    for (let px = minX; px <= maxX; px += 1) {
      if (distanceToSegment(px + 0.5, py + 0.5, x1, y1, x2, y2) <= half) {
        surface.blendPixel(px, py, color);
      }
    }
  }
}

function drawCheck(surface, x, y, size, color) {
  drawLine(surface, x, y + size * 0.55, x + size * 0.28, y + size * 0.82, size * 0.16, color);
  drawLine(surface, x + size * 0.28, y + size * 0.82, x + size, y, size * 0.16, color);
}

function drawTrash(surface, x, y, w, h, color) {
  fillRoundedRect(surface, x + w * 0.18, y + h * 0.24, w * 0.64, h * 0.58, w * 0.12, color);
  fillRoundedRect(surface, x + w * 0.1, y + h * 0.18, w * 0.8, h * 0.1, w * 0.05, color);
  fillRoundedRect(surface, x + w * 0.35, y + h * 0.1, w * 0.3, h * 0.08, w * 0.04, color);
  drawLine(surface, x + w * 0.38, y + h * 0.35, x + w * 0.38, y + h * 0.68, w * 0.07, PALETTE.panelSolid);
  drawLine(surface, x + w * 0.5, y + h * 0.35, x + w * 0.5, y + h * 0.68, w * 0.07, PALETTE.panelSolid);
  drawLine(surface, x + w * 0.62, y + h * 0.35, x + w * 0.62, y + h * 0.68, w * 0.07, PALETTE.panelSolid);
}

function drawGlyph(surface, ch, x, y, scale, color) {
  const glyph = FONT[ch] || FONT[" "];
  for (let row = 0; row < glyph.length; row += 1) {
    for (let col = 0; col < glyph[row].length; col += 1) {
      if (glyph[row][col] === "1") {
        fillRect(surface, x + col * scale, y + row * scale, scale, scale, color);
      }
    }
  }
}

function measureText(text, scale, tracking = scale) {
  const width = text.length === 0 ? 0 : text.length * 5 * scale + Math.max(0, text.length - 1) * tracking;
  return { width, height: 7 * scale };
}

function drawText(surface, text, x, y, scale, color, tracking = scale) {
  let cursor = x;
  for (const ch of text) {
    drawGlyph(surface, ch, cursor, y, scale, color);
    cursor += 5 * scale + tracking;
  }
}

function wrapLines(text, scale, maxWidth, tracking = scale) {
  const words = text.split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (measureText(next, scale, tracking).width <= maxWidth || current === "") {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

function drawTextBlock(surface, text, x, y, maxWidth, scale, color, tracking = scale, lineGap = scale * 3) {
  const lines = wrapLines(text, scale, maxWidth, tracking);
  lines.forEach((line, index) => {
    drawText(surface, line, x, y + index * (7 * scale + lineGap), scale, color, tracking);
  });
  return lines.length * (7 * scale + lineGap) - lineGap;
}

function drawShadowedPanel(surface, x, y, w, h, radius) {
  fillRoundedRect(surface, x + 10, y + 16, w, h, radius, PALETTE.shadow);
  fillRoundedRect(surface, x + 4, y + 8, w, h, radius, withAlpha(PALETTE.shadowStrong, 28));
  fillRoundedRect(surface, x, y, w, h, radius, PALETTE.panel);
  fillRoundedRect(surface, x, y, w, h, radius, withAlpha(PALETTE.border, 36));
}

function drawStatCard(surface, x, y, w, h, label, value) {
  fillRoundedRect(surface, x, y, w, h, 18, withAlpha(PALETTE.panelSolid, 225));
  fillRoundedRect(surface, x, y, w, h, 18, withAlpha(PALETTE.border, 40));
  const labelScale = Math.max(2, Math.min(4, Math.floor((w - 36) / Math.max(1, label.length * 6))));
  const labelTracking = Math.max(1, Math.floor(labelScale / 2));
  drawText(surface, label, x + 18, y + 18, labelScale, PALETTE.text, labelTracking);
  drawText(surface, String(value), x + 18, y + 58, 8, PALETTE.text, 4);
}

function drawButton(surface, x, y, w, h, label, variant = "primary") {
  const color =
    variant === "danger"
      ? lerpColor(PALETTE.red, PALETTE.redDark, 0.3)
      : variant === "muted"
        ? rgba(121, 100, 79, 255)
        : lerpColor(PALETTE.green, PALETTE.greenDark, 0.3);
  fillRoundedRect(surface, x, y + 6, w, h, 18, withAlpha(PALETTE.shadowStrong, 40));
  fillRoundedRect(surface, x, y, w, h, 18, color);
  const maxByHeight = Math.max(2, Math.floor(h / 14));
  const maxByWidth = Math.max(2, Math.floor((w - 18) / Math.max(1, label.length * 6)));
  const textScale = Math.min(maxByHeight, maxByWidth);
  const tracking = Math.max(1, Math.floor(textScale / 2));
  const m = measureText(label, textScale, tracking);
  drawText(surface, label, x + Math.round((w - m.width) / 2), y + Math.round((h - m.height) / 2), textScale, PALETTE.white, tracking);
}

function drawCheckbox(surface, x, y, size, checked = false) {
  fillRoundedRect(surface, x, y, size, size, Math.max(3, size * 0.22), PALETTE.white);
  fillRoundedRect(surface, x, y, size, size, Math.max(3, size * 0.22), withAlpha(PALETTE.greenDark, 40));
  if (checked) {
    fillRoundedRect(surface, x + 1, y + 1, size - 2, size - 2, Math.max(3, size * 0.22), PALETTE.red);
    drawCheck(surface, x + size * 0.2, y + size * 0.2, size * 0.55, PALETTE.white);
  }
}

function drawSidebar(surface, x, y, w, h, options = {}) {
  const { enabled = true, selectedRows = [], showActionBar = false, compactActionBar = false, actionLabel = "DELETE SELECTED" } = options;
  fillRoundedRect(surface, x, y, w, h, 24, rgba(29, 29, 32, 255));
  fillRect(surface, x, y + 60, w, h - 60, rgba(24, 24, 27, 255));
  fillRect(surface, x, y, w, 60, rgba(35, 35, 39, 255));
  drawText(surface, "CHAT LIST", x + 28, y + 22, 4, rgba(226, 225, 221, 255), 3);

  const rowHeight = 68;
  const startY = y + 92;
  const titles = [
    "PROJECT NOTES",
    "SPRING CLEANUP",
    "VACATION PLAN",
    "GROCERY IDEAS",
    "RECIPE TESTS",
    "INVOICE DRAFT",
    "BOOKMARK LIST",
  ];

  titles.forEach((title, index) => {
    const rowY = startY + index * (rowHeight + 10);
    if (rowY + rowHeight > y + h - 28) {
      return;
    }
    const isSelected = selectedRows.includes(index);
    fillRoundedRect(surface, x + 16, rowY, w - 32, rowHeight, 18, isSelected ? rgba(96, 39, 31, 255) : rgba(39, 39, 44, 255));
    if (enabled) {
      drawCheckbox(surface, x + 32, rowY + 18, 22, isSelected);
    }
    drawText(surface, title, x + (enabled ? 72 : 32), rowY + 20, 3, rgba(238, 237, 232, 255), 2);
    fillRect(surface, x + w - 70, rowY + 31, 24, 4, rgba(150, 149, 145, 255));
    fillCircle(surface, x + w - 38, rowY + 33, 3, rgba(150, 149, 145, 255));
  });

  if (showActionBar) {
    const barW = w - 24;
    const barH = 112;
    const barX = x + 12;
    const barY = y + h - barH - 12;
    fillRoundedRect(surface, barX + 8, barY + 12, barW, barH, 24, withAlpha(PALETTE.shadowStrong, 55));
    fillRoundedRect(surface, barX, barY, barW, barH, 24, PALETTE.panelSolid);
    drawText(surface, "BULK DELETE", barX + 20, barY + 18, 2, PALETTE.muted, 1);
    drawText(surface, `${selectedRows.length} SELECTED`, barX + 20, barY + 40, 4, PALETTE.text, 2);
    if (compactActionBar) {
      drawButton(surface, barX + 12, barY + 66, barW - 24, 30, actionLabel, "danger");
    } else {
      drawButton(surface, barX + 12, barY + 68, 72, 28, "CLEAR", "muted");
      drawButton(surface, barX + 92, barY + 68, 88, 28, "CANCEL RUN", "muted");
      drawButton(surface, barX + barW - 136, barY + 68, 124, 28, actionLabel, "danger");
    }
  }
}

function drawBrowserFrame(surface, x, y, w, h) {
  fillRoundedRect(surface, x + 10, y + 16, w, h, 26, withAlpha(PALETTE.shadowStrong, 50));
  fillRoundedRect(surface, x, y, w, h, 26, rgba(248, 245, 236, 255));
  fillRect(surface, x, y + 62, w, h - 62, rgba(251, 248, 239, 255));
  fillRect(surface, x, y, w, 62, rgba(235, 228, 212, 255));
  fillCircle(surface, x + 30, y + 31, 7, rgba(228, 112, 92, 255));
  fillCircle(surface, x + 56, y + 31, 7, rgba(219, 182, 76, 255));
  fillCircle(surface, x + 82, y + 31, 7, rgba(104, 186, 120, 255));
  fillRoundedRect(surface, x + 116, y + 16, w - 146, 30, 15, rgba(251, 248, 239, 255));
}

function drawPopup(surface, x, y, w, h, mode = "enable") {
  drawShadowedPanel(surface, x, y, w, h, 28);
  drawText(surface, "INLINE SELECTION", x + 28, y + 20, 3, PALETTE.greenSoft, 3);
  drawText(surface, "CHATGPT BULK DELETE", x + 28, y + 54, 5, PALETTE.text, 3);
  drawText(surface, "STATUS", x + 28, y + 120, 5, PALETTE.text, 4);

  const statusText = mode === "progress" ? "DELETE RUN IN PROGRESS" : mode === "review" ? "DELETE RUN COMPLETED" : "CHECKBOX MODE IS OFF";
  drawTextBlock(surface, statusText, x + 28, y + 156, w - 56, 3, PALETTE.muted, 2, 10);

  drawStatCard(surface, x + 28, y + 218, 118, 116, "DISCOVERED", 57);
  drawStatCard(surface, x + 160, y + 218, 118, 116, "SELECTED", mode === "enable" ? 0 : 9);
  drawStatCard(surface, x + 292, y + 218, 118, 116, "DELETED", mode === "review" ? 9 : 0);
  drawStatCard(surface, x + 424, y + 218, 118, 116, "FAILED", 0);

  drawText(surface, "ACTIONS", x + 28, y + 370, 5, PALETTE.text, 4);
  if (mode === "enable") {
    drawButton(surface, x + 28, y + 424, 240, 58, "ENABLE CHECKBOXES", "primary");
    drawButton(surface, x + 286, y + 424, 240, 58, "REFRESH SIDEBAR", "muted");
  } else if (mode === "progress") {
    drawButton(surface, x + 28, y + 424, 240, 58, "REFRESH SIDEBAR", "primary");
    drawButton(surface, x + 286, y + 424, 240, 58, "CANCEL RUN", "muted");
  } else {
    drawButton(surface, x + 28, y + 424, 240, 58, "DISABLE CHECKBOXES", "primary");
    drawButton(surface, x + 286, y + 424, 240, 58, "REFRESH SIDEBAR", "muted");
  }
}

function drawHeroBackdrop(surface) {
  fillVerticalGradient(surface, rgba(244, 239, 228, 255), rgba(231, 220, 198, 255));
  fillEllipse(surface, surface.width * 0.12, surface.height * 0.18, surface.width * 0.22, surface.height * 0.2, withAlpha(PALETTE.red, 32));
  fillEllipse(surface, surface.width * 0.82, surface.height * 0.16, surface.width * 0.24, surface.height * 0.18, withAlpha(PALETTE.greenSoft, 42));
  fillEllipse(surface, surface.width * 0.48, surface.height * 0.86, surface.width * 0.36, surface.height * 0.22, withAlpha(PALETTE.gold, 34));
}

function drawIcon(surface) {
  const pad = Math.round(surface.width * 0.125);
  const tile = surface.width - pad * 2;
  fillRoundedRect(surface, pad, pad, tile, tile, tile * 0.23, PALETTE.panelSolid);
  fillRoundedRect(surface, pad, pad, tile, tile, tile * 0.23, withAlpha(PALETTE.border, 54));
  fillRoundedRect(surface, pad + tile * 0.12, pad + tile * 0.18, tile * 0.76, tile * 0.16, tile * 0.08, rgba(45, 57, 54, 255));
  fillRoundedRect(surface, pad + tile * 0.12, pad + tile * 0.4, tile * 0.62, tile * 0.12, tile * 0.06, rgba(67, 81, 77, 255));
  fillRoundedRect(surface, pad + tile * 0.12, pad + tile * 0.58, tile * 0.5, tile * 0.12, tile * 0.06, rgba(90, 103, 100, 255));

  const box = tile * 0.16;
  drawCheckbox(surface, pad + tile * 0.16, pad + tile * 0.18, box, true);
  drawCheckbox(surface, pad + tile * 0.16, pad + tile * 0.4, box, true);
  drawCheckbox(surface, pad + tile * 0.16, pad + tile * 0.58, box, false);

  fillCircle(surface, pad + tile * 0.74, pad + tile * 0.72, tile * 0.19, PALETTE.red);
  drawTrash(surface, pad + tile * 0.64, pad + tile * 0.62, tile * 0.22, tile * 0.22, PALETTE.panelSolid);
}

function generateIcons() {
  [16, 32, 48, 128].forEach((size) => {
    const surface = new Surface(size, size, PALETTE.clear);
    drawIcon(surface);
    writePng(surface, path.join(ICON_DIR, `icon${size}.png`));
  });
}

function drawPromo(surface, layout = "small") {
  drawHeroBackdrop(surface);
  const iconTile = layout === "marquee" ? 340 : 180;
  const iconSurface = new Surface(iconTile, iconTile, PALETTE.clear);
  drawIcon(iconSurface);
  for (let y = 0; y < iconTile; y += 1) {
    for (let x = 0; x < iconTile; x += 1) {
      const i = (y * iconTile + x) * 4;
      const pixel = [
        iconSurface.pixels[i],
        iconSurface.pixels[i + 1],
        iconSurface.pixels[i + 2],
        iconSurface.pixels[i + 3],
      ];
      surface.blendPixel((layout === "marquee" ? 120 : 38) + x, (layout === "marquee" ? 110 : 52) + y, pixel);
    }
  }

  const cardX = layout === "marquee" ? 560 : 220;
  const cardY = layout === "marquee" ? 84 : 42;
  const cardW = layout === "marquee" ? 700 : 180;
  const cardH = layout === "marquee" ? 390 : 190;
  drawShadowedPanel(surface, cardX, cardY, cardW, cardH, 34);

  const rowCount = layout === "marquee" ? 5 : 3;
  for (let i = 0; i < rowCount; i += 1) {
    const rowY = cardY + 38 + i * (layout === "marquee" ? 66 : 48);
    drawCheckbox(surface, cardX + 28, rowY + 8, layout === "marquee" ? 26 : 18, i < rowCount - 1);
    fillRoundedRect(surface, cardX + (layout === "marquee" ? 68 : 56), rowY, cardW * (0.62 - i * 0.05), layout === "marquee" ? 34 : 26, 12, rgba(66, 79, 75, 255));
    fillCircle(surface, cardX + cardW - 46, rowY + (layout === "marquee" ? 17 : 13), layout === "marquee" ? 6 : 4, PALETTE.muted);
  }

  fillCircle(surface, cardX + cardW - 84, cardY + cardH - 82, layout === "marquee" ? 58 : 38, PALETTE.red);
  drawTrash(
    surface,
    cardX + cardW - (layout === "marquee" ? 114 : 104),
    cardY + cardH - (layout === "marquee" ? 112 : 100),
    layout === "marquee" ? 62 : 46,
    layout === "marquee" ? 62 : 46,
    PALETTE.panelSolid,
  );
}

function generatePromos() {
  const small = new Surface(440, 280, PALETTE.cream);
  drawPromo(small, "small");
  writePng(small, path.join(STORE_DIR, "promo-small-440x280.png"));

  const marquee = new Surface(1400, 560, PALETTE.cream);
  drawPromo(marquee, "marquee");
  writePng(marquee, path.join(STORE_DIR, "promo-marquee-1400x560.png"));
}

function drawScreenshotEnable(surface) {
  drawHeroBackdrop(surface);
  drawBrowserFrame(surface, 70, 52, 1140, 690);
  drawSidebar(surface, 96, 94, 282, 610, { enabled: false, selectedRows: [] });
  drawPopup(surface, 608, 102, 566, 524, "enable");
}

function drawScreenshotSelect(surface) {
  drawHeroBackdrop(surface);
  drawBrowserFrame(surface, 70, 52, 1140, 690);
  drawSidebar(surface, 96, 94, 360, 610, { enabled: true, selectedRows: [0, 1, 4, 5], showActionBar: true, compactActionBar: true });
  drawShadowedPanel(surface, 500, 114, 654, 528, 34);
  drawText(surface, "SELECT CHATS", 542, 154, 6, PALETTE.text, 3);
  drawTextBlock(surface, "TICK THE CHATS YOU WANT TO DELETE", 542, 208, 520, 4, PALETTE.muted, 2, 12);
  drawStatCard(surface, 542, 292, 164, 134, "DISCOVERED", 57);
  drawStatCard(surface, 724, 292, 164, 134, "SELECTED", 4);
  drawStatCard(surface, 906, 292, 164, 134, "FAILED", 0);
  drawButton(surface, 542, 486, 210, 58, "CLEAR SELECTION", "muted");
  drawButton(surface, 772, 486, 298, 58, "DELETE SELECTED", "danger");
}

function drawScreenshotReview(surface) {
  drawHeroBackdrop(surface);
  drawBrowserFrame(surface, 70, 52, 1140, 690);
  drawSidebar(surface, 96, 94, 360, 610, { enabled: true, selectedRows: [0, 1, 2, 3, 4, 5], showActionBar: true, compactActionBar: true, actionLabel: "DELETE SELECTED" });

  const modalX = 402;
  const modalY = 170;
  const modalW = 520;
  const modalH = 336;
  fillRect(surface, 70, 52, 1140, 690, rgba(17, 12, 8, 120));
  drawShadowedPanel(surface, modalX, modalY, modalW, modalH, 28);
  drawText(surface, "DELETE 9 SELECTED CHATS", modalX + 28, modalY + 28, 4, PALETTE.text, 2);
  drawTextBlock(surface, "THIS ACTION REMOVES THE SELECTED CHAT TITLES PERMANENTLY", modalX + 28, modalY + 78, modalW - 56, 3, PALETTE.muted, 2, 10);
  drawText(surface, "PROJECT NOTES", modalX + 28, modalY + 178, 3, PALETTE.text, 2);
  drawText(surface, "SPRING CLEANUP", modalX + 28, modalY + 212, 3, PALETTE.text, 2);
  drawText(surface, "VACATION PLAN", modalX + 28, modalY + 246, 3, PALETTE.text, 2);
  drawText(surface, "GROCERY IDEAS", modalX + 28, modalY + 280, 3, PALETTE.text, 2);
  drawButton(surface, modalX + modalW - 196, modalY + modalH - 62, 84, 34, "CANCEL", "muted");
  drawButton(surface, modalX + modalW - 100, modalY + modalH - 62, 72, 34, "DELETE", "danger");
}

function generateScreenshots() {
  const screenshots = [
    ["screenshot-1-enable-checkboxes-1280x800.png", drawScreenshotEnable],
    ["screenshot-2-select-chats-1280x800.png", drawScreenshotSelect],
    ["screenshot-3-review-delete-flow-1280x800.png", drawScreenshotReview],
  ];

  screenshots.forEach(([filename, draw]) => {
    const surface = new Surface(1280, 800, PALETTE.cream);
    draw(surface);
    writePng(surface, path.join(STORE_DIR, filename));
  });
}

generateIcons();
generatePromos();
generateScreenshots();

console.log("Generated publish assets.");
