// Builds the demo photos from two CC0 pictures. All damage and dashboards here are drawn, not real.
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const W = 1400;
const wobble = (x1, y1, x2, y2, seed, n = 14) => {
  let r = seed;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280 - 0.5);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return `${i ? "L" : "M"}${(x1 + (x2 - x1) * t + rnd() * 3).toFixed(1)} ${(y1 + (y2 - y1) * t + rnd() * 4).toFixed(1)}`;
  }).join(" ");
};
const stroke = (d, color, width, opacity) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round"/>`;

// New damage on trip T-1042: a long scratch across the rear bumper corner.
const scratch = [
  [[700, 548, 905, 588], 3, "#3b3d40", 3.4, 0.85],
  [[704, 551, 903, 592], 4, "#f4f4f2", 1.4, 0.8],
  [[722, 566, 880, 598], 8, "#4a4c50", 2.2, 0.75],
  [[760, 560, 850, 577], 21, "#55585c", 1.6, 0.6],
].map(([p, s, c, w, o]) => stroke(wobble(...p, s), c, w, o)).join("");

// Old scuff on the front bumper: present before AND after, so it must not be charged.
const oldScuff = [
  [[640, 668, 712, 677], 5, "#4b4d50", 3, 0.7],
  [[646, 677, 704, 685], 9, "#5b5d60", 2.4, 0.6],
  [[652, 661, 694, 667], 13, "#66686b", 2, 0.55],
].map(([p, s, c, w, o]) => stroke(wobble(...p, s), c, w, o)).join("");

async function car(angle, out, { marks = "", after = false } = {}) {
  const base = sharp(`assets/source/camry-${angle}.jpg`).resize(W);
  const { data, info } = await base.toBuffer({ resolveWithObject: true });
  let img = sharp(data).composite([
    { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${info.width}" height="${info.height}">${marks}</svg>`) },
  ]);
  if (after) {
    // Slightly different framing and light, as a second phone photo would have.
    const buf = await img.toBuffer();
    img = sharp(buf)
      .extract({ left: 22, top: 12, width: info.width - 40, height: info.height - 26 })
      .resize(W)
      .modulate({ brightness: 0.93, saturation: 0.92 });
  }
  await img.jpeg({ quality: 82 }).toFile(out);
}

async function dash(out, odometer, eighths) {
  const angle = (e) => Math.PI * (1 - e / 8);
  const pt = (e, r) => [980 + Math.cos(angle(e)) * r, 470 - Math.sin(angle(e)) * r];
  const ticks = Array.from({ length: 9 }, (_, e) => {
    const [x1, y1] = pt(e, 190), [x2, y2] = pt(e, e % 4 ? 168 : 152);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#e8eaed" stroke-width="${e % 4 ? 4 : 8}"/>`;
  }).join("");
  const [nx, ny] = pt(eighths, 148);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="829" font-family="Helvetica, Arial" fill="#e8eaed">
    <rect width="1400" height="829" fill="#0c0e11"/><rect x="60" y="90" width="1280" height="640" rx="90" fill="#15181d" stroke="#2b3038" stroke-width="6"/>
    <text x="400" y="300" font-size="40" fill="#9aa3ad" text-anchor="middle">ODO</text>
    <text x="400" y="430" font-size="118" text-anchor="middle" font-family="Menlo, monospace">${odometer}</text>
    <text x="400" y="500" font-size="40" fill="#9aa3ad" text-anchor="middle">miles</text>
    ${ticks}<text x="742" y="485" font-size="50">E</text><text x="1188" y="485" font-size="50">F</text><text x="980" y="262" font-size="38" text-anchor="middle">1/2</text>
    <line x1="980" y1="470" x2="${nx}" y2="${ny}" stroke="#ff7a45" stroke-width="11" stroke-linecap="round"/><circle cx="980" cy="470" r="22" fill="#ff7a45"/>
    <text x="980" y="560" font-size="40" fill="#9aa3ad" text-anchor="middle">FUEL</text>
    <text x="700" y="785" font-size="26" fill="#6b737d" text-anchor="middle">Simulated dashboard for demo</text></svg>`;
  await sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toFile(out);
}

const trips = [
  { id: "T-1042", before: [42100, 8], after: [42620, 6], old: oldScuff, fresh: scratch },
  { id: "T-1045", before: [31560, 8], after: [31870, 8] },
  { id: "T-1031", before: [58230, 8], after: [59310, 7] },
];
for (const t of trips) {
  const dir = `public/photos/${t.id}`;
  await mkdir(dir, { recursive: true });
  await car("front", `${dir}/before-front.jpg`, { marks: t.old });
  await car("rear", `${dir}/before-rear.jpg`);
  await car("front", `${dir}/after-front.jpg`, { marks: t.old, after: true });
  await car("rear", `${dir}/after-rear.jpg`, { marks: t.fresh, after: true });
  await dash(`${dir}/before-dash.jpg`, ...t.before);
  await dash(`${dir}/after-dash.jpg`, ...t.after);
}
console.log("Demo photos written to public/photos");
