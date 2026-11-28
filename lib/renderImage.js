import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

const FONT_URLS = [
  ["Hind Siliguri", "https://raw.githubusercontent.com/google/fonts/main/ofl/hindsiliguri/HindSiliguri-Regular.ttf"],
  ["Hind Siliguri", "https://raw.githubusercontent.com/google/fonts/main/ofl/hindsiliguri/HindSiliguri-Bold.ttf"],
  ["Kalam", "https://raw.githubusercontent.com/google/fonts/main/ofl/kalam/Kalam-Regular.ttf"],
  ["Kalam", "https://raw.githubusercontent.com/google/fonts/main/ofl/kalam/Kalam-Bold.ttf"],
];

let fontsPromise = null;
async function ensureFonts() {
  if (!fontsPromise) {
    fontsPromise = (async () => {
      for (const [family, url] of FONT_URLS) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`font fetch failed: ${url}`);
        const buffer = Buffer.from(await response.arrayBuffer());
        GlobalFonts.register(buffer, family);
      }
    })();
  }
  return fontsPromise;
}

const SUPER = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "+": "⁺", "-": "⁻", "−": "⁻", "n": "ⁿ", "x": "ˣ", "(": "⁽", ")": "⁾" };
const SUB = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉", "a": "ₐ", "e": "ₑ", "h": "ₕ", "i": "ᵢ", "j": "ⱼ", "k": "ₖ", "l": "ₗ", "m": "ₘ", "n": "ₙ", "o": "ₒ", "p": "ₚ", "r": "ᵣ", "s": "ₛ", "t": "ₜ", "u": "ᵤ", "v": "ᵥ", "x": "ₓ", "+": "₊", "-": "₋", "−": "₋" };
const FRACTIONS = { "1/2": "½", "1/3": "⅓", "2/3": "⅔", "1/4": "¼", "3/4": "¾", "1/5": "⅕", "2/5": "⅖", "3/5": "⅗", "4/5": "⅘", "1/6": "⅙", "5/6": "⅚", "1/8": "⅛", "3/8": "⅜", "5/8": "⅝", "7/8": "⅞" };

function mapScript(text, map) {
  return [...text].map((ch) => map[ch] || ch).join("");
}

export function preprocessMath(text) {
  let out = String(text || "");
  out = out.replace(/\^\(([^()]*)\)/g, (_, inner) => mapScript(inner, SUPER));
  out = out.replace(/\^([A-Za-z0-9+\-−]+)/g, (_, inner) => mapScript(inner, SUPER));
  out = out.replace(/_\(([^()]*)\)/g, (_, inner) => mapScript(inner, SUB));
  out = out.replace(/_([A-Za-z0-9]+)/g, (_, inner) => mapScript(inner, SUB));
  out = out.replace(/(?<![\w.])(\d+)\/(\d+)(?![\w.])/g, (whole) => FRACTIONS[whole] || whole);
  return out;
}

function wrapText(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of String(text).split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate;
      } else {
        if (line) lines.push(line);
        if (ctx.measureText(word).width <= maxWidth) {
          line = word;
        } else {
          let chunk = "";
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else chunk += ch;
          }
          line = chunk;
        }
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

const WIDTH = 1040;
const PAD = 36;

function renderBlocks(blocks, theme, ruled = false) {
  const measure = createCanvas(WIDTH, 10).getContext("2d");
  const laidOut = blocks.map((block) => {
    measure.font = `${block.bold ? "bold " : ""}${block.size}px ${block.font}`;
    return { ...block, lines: wrapText(measure, preprocessMath(block.text), WIDTH - PAD * 2) };
  });
  const height = Math.ceil(
    PAD * 2 + laidOut.reduce((sum, b) => sum + b.lines.length * b.lineHeight + (b.gapAfter || 0), 0)
  );
  const SCALE = 3;
  const canvas = createCanvas(WIDTH * SCALE, Math.max(height, 120) * SCALE);
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);
  const ink = theme === "dark" ? "#e9effa" : "#17233c";
  if (ruled) {
    ctx.strokeStyle = theme === "dark" ? "rgba(156,194,242,0.18)" : "rgba(29,92,158,0.16)";
    ctx.lineWidth = 1;
    for (let y = PAD + 44; y < height; y += 52) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }
  }
  ctx.fillStyle = ink;
  ctx.textBaseline = "top";
  let y = PAD;
  for (const block of laidOut) {
    ctx.font = `${block.bold ? "bold " : ""}${block.size}px ${block.font}`;
    if (block.color) ctx.fillStyle = block.color;
    else ctx.fillStyle = ink;
    for (const line of block.lines) {
      ctx.fillText(line, PAD, y);
      y += block.lineHeight;
    }
    y += block.gapAfter || 0;
  }
  return canvas.toBuffer("image/png");
}

export async function renderQuestionImage(q, theme = "light") {
  await ensureFonts();
  const blocks = [
    { text: q.question, bold: true, size: 36, lineHeight: 54, font: '"Hind Siliguri"', gapAfter: 18 },
  ];
  if (q.type === "mcq") {
    const labels = ["ক", "খ", "গ", "ঘ"];
    (q.options || []).forEach((opt, i) => {
      blocks.push({ text: `(${labels[i]}) ${opt}`, bold: false, size: 34, lineHeight: 50, font: '"Hind Siliguri"', gapAfter: 10 });
    });
  }
  return renderBlocks(blocks, theme, false);
}

export async function renderExplanationImage(q, explanation, theme = "light") {
  await ensureFonts();
  const blocks = [
    {
      text: `সঠিক উত্তর: ${explanation.answerText}`,
      bold: true,
      size: 34,
      lineHeight: 50,
      font: '"Hind Siliguri"',
      gapAfter: 16,
      color: theme === "dark" ? "#7ed492" : "#1d7a3a",
    },
  ];
  for (const section of explanation.sections) {
    blocks.push({
      text: `${section.label}: ${section.value}`,
      bold: false,
      size: 33,
      lineHeight: 52,
      font: '"Kalam", "Hind Siliguri"',
      gapAfter: 14,
    });
  }
  return renderBlocks(blocks, theme, true);
}
