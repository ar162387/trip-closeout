// Builds the starting fleet photos and the return photos to upload.
// The cars are real (US government NHTSA photos, see README). All damage and dashboards here are drawn.
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const W = 1400;
// A scrape is many fine, nearly straight lines of different lengths and strengths.
// [from x, from y, to x, to y], how tall the scrape is, number of lines, colours.
const scrape = ([x1, y1, x2, y2], height, count, colors, seed) => {
  let r = seed;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  return Array.from({ length: count }, (_, i) => {
    const from = rnd() * 0.35, to = 1 - rnd() * 0.35, off = (rnd() - 0.5) * height, bend = (rnd() - 0.5) * 3;
    const at = (t, extra = 0) => `${(x1 + (x2 - x1) * t).toFixed(1)} ${(y1 + (y2 - y1) * t + off + extra).toFixed(1)}`;
    return `<path d="M${at(from)} Q${at((from + to) / 2, bend)} ${at(to, (rnd() - 0.5) * 3)}" fill="none" stroke="${colors[i % colors.length]}" stroke-width="${(0.7 + rnd() * 1.7).toFixed(1)}" stroke-opacity="${(0.45 + rnd() * 0.45).toFixed(2)}" stroke-linecap="round"/>`;
  }).join("");
};

// Corolla: an old scuff on the front bumper, there at pickup and return, so it must not be charged.
const oldScuff = scrape([846, 596, 916, 606], 22, 12, ["#4b4d50", "#66686b", "#5b5d60"], 5);
const corollaRearScratch = scrape([818, 564, 1008, 574], 13, 11, ["#3b3d40", "#f4f4f2", "#4a4c50"], 3);
const corollaBonnetScratch = scrape([766, 392, 1004, 426], 9, 8, ["#33363a", "#f2f2ef", "#44474b"], 7);
const compassDoorScrape = scrape([342, 516, 526, 544], 34, 22, ["#e8ebee", "#1c2733", "#c9d0d8"], 6);
const wrxDoorScratch = scrape([460, 428, 606, 456], 16, 13, ["#f1eeea", "#4a2a18", "#e6ddd4"], 8);

// The test lab's ID stickers. "paint" ones are filled from the bodywork around them, "plate" ones are blanked.
const STICKERS = {
  "corolla-front": { paint: ["591,371 664,379 664,386 641,432 566,422 566,415"] },
  "corolla-rear": { paint: ["619,471 631,420 637,408 688,409 695,424 683,476 640,474"] },
  "tucson-front": { paint: ["409,363 464,370 460,382 402,375"], plate: ["1188,596 1258,586 1259,609 1190,619"] },
  "tucson-rear": { paint: ["387,410 443,409 440,422 382,423", "1156,510 1223,508 1223,531 1156,533"] },
  "compass-front": { paint: ["349,301 403,309 410,312 401,331 391,327 346,326 336,316"], plate: ["1131,541 1222,531 1224,551 1133,561"] },
  "compass-rear": { paint: ["383,327 441,329 449,332 442,353 430,348 382,351 376,344"], plate: ["1122,380 1197,376 1199,396 1124,400"] },
  "wrx-front": { paint: ["344,356 392,365 385,381 336,370"], plate: ["1167,574 1231,566 1232,580 1168,593"] },
  "wrx-rear": { paint: ["395,352 451,352 445,367 391,367"], plate: ["1155,401 1214,395 1216,409 1157,415"] },
};

/** Fills the shapes smoothly from the paint around them, by repeatedly averaging each pixel's neighbours. */
async function fill(data, width, height, shapes) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%"/>${shapes.map((p) => `<polygon points="${p}" fill="#fff"/>`).join("")}</svg>`;
  const mask = await sharp(Buffer.from(svg)).greyscale().raw().toBuffer();
  const inside = [];
  mask.forEach((v, i) => v && inside.push(i));
  const px = Float32Array.from(data);
  for (let pass = 0; pass < 1500; pass++)
    for (const i of inside) for (let k = 0; k < 3; k++) px[i * 3 + k] = (px[(i - 1) * 3 + k] + px[(i + 1) * 3 + k] + px[(i - width) * 3 + k] + px[(i + width) * 3 + k]) / 4;
  for (const i of inside) for (let k = 0; k < 3; k++) data[i * 3 + k] = Math.round(px[i * 3 + k]);
}

async function car(name, out, { marks = "", after = false } = {}) {
  const { data, info: { width, height } } = await sharp(`assets/source/${name}.jpg`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { paint = [], plate = [] } = STICKERS[name];
  await fill(data, width, height, paint);
  const over = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${plate.map((p) => `<polygon points="${p}" fill="#e4e5e4"/>`).join("")}${marks}</svg>`;
  const photo = await sharp(data, { raw: { width, height, channels: 3 } }).composite([{ input: Buffer.from(over) }]).png().toBuffer();
  let img = sharp(photo);
  if (after)
    // Slightly different framing and light, as a second phone photo would have.
    img = img.extract({ left: 22, top: 12, width: width - 40, height: height - 26 }).resize(W).modulate({ brightness: 0.93, saturation: 0.92 });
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
    <text x="980" y="560" font-size="40" fill="#9aa3ad" text-anchor="middle">FUEL</text></svg>`;
  await sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toFile(out);
}

// Pickup photos the fleet starts with. src/lib/seed.ts loads these on first run.
const fleet = {
  corolla: { odometer: 42100, front: oldScuff },
  tucson: { odometer: 31560 },
  compass: { odometer: 58230 },
  wrx: { odometer: 12480 },
};
// Return photos to upload by hand. They are not used by the app itself.
const returns = {
  "1-corolla-new-scratch": { car: "corolla", odometer: 42620, fuel: 6, front: oldScuff, rear: corollaRearScratch },
  "2-tucson-no-damage": { car: "tucson", odometer: 31870 },
  "3-compass-late-door-scrape": { car: "compass", odometer: 59510, fuel: 7, front: compassDoorScrape },
  "4-corolla-next-trip": { car: "corolla", odometer: 42900, fuel: 5, front: oldScuff + corollaBonnetScratch, rear: corollaRearScratch },
  "5-wrx-door-scratch": { car: "wrx", odometer: 12700, fuel: 4, rear: wrxDoorScratch },
};
async function set(dir, dashName, { car: name, odometer, fuel = 8, front, rear }, after) {
  await mkdir(dir, { recursive: true });
  await Promise.all([
    car(`${name}-front`, `${dir}/front.jpg`, { marks: front, after }),
    car(`${name}-rear`, `${dir}/rear.jpg`, { marks: rear, after }),
    dash(`${dir}/${dashName}.jpg`, odometer, fuel),
  ]);
}
for (const [name, c] of Object.entries(fleet)) await set(`assets/fleet/${name}`, "dash", { car: name, ...c }, false);
for (const [name, r] of Object.entries(returns)) await set(`test-photos/${name}`, "dashboard", r, true);
console.log("Fleet photos are in assets/fleet, return photos to upload are in test-photos");
