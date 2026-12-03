import fs from "fs";
import path from "path";
import zlib from "zlib";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Standard CRC32 lookup table required by the PNG file format
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

const crc32 = (buffer) => {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc = crcTable[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

const createChunk = (type, data) => {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
};

// Draws a crisp 512x512 brown-and-white school emblem PNG with "LW" monogram
const generateSchoolLogoPng = () => {
  const width = 512;
  const height = 512;
  const raw = Buffer.alloc((width * 3 + 1) * height);

  const DARK_BROWN = [62, 39, 35]; // #3E2723
  const WARM_BROWN = [121, 85, 72]; // #795548
  const CREAM = [250, 246, 241]; // #FAF6F1
  const TEAL = [47, 125, 115]; // #2F7D73
  const WHITE = [255, 255, 255];

  const setPixel = (x, y, rgb) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const offset = y * (width * 3 + 1) + 1 + x * 3;
    raw[offset] = rgb[0];
    raw[offset + 1] = rgb[1];
    raw[offset + 2] = rgb[2];
  };

  const fillRect = (x0, y0, w, h, rgb) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        setPixel(x, y, rgb);
      }
    }
  };

  // Fill row filter bytes (0) and dark brown background
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    for (let x = 0; x < width; x++) {
      setPixel(x, y, DARK_BROWN);
    }
  }

  // Cream outer border frame
  fillRect(28, 28, 456, 12, CREAM);
  fillRect(28, 472, 456, 12, CREAM);
  fillRect(28, 28, 12, 456, CREAM);
  fillRect(472, 28, 12, 456, CREAM);

  // Subtle warm brown inner badge panel
  fillRect(64, 64, 384, 384, WARM_BROWN);
  fillRect(78, 78, 356, 356, DARK_BROWN);

  // Draw bold geometric "L"
  fillRect(118, 150, 34, 170, WHITE);
  fillRect(118, 286, 102, 34, WHITE);

  // Draw bold geometric "W"
  fillRect(244, 150, 30, 170, WHITE);
  fillRect(368, 150, 30, 170, WHITE);
  fillRect(306, 200, 30, 120, WHITE);
  fillRect(244, 286, 154, 34, WHITE);

  // Muted teal school accent bar below monogram
  fillRect(146, 358, 220, 18, TEAL);

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 2; // RGB color
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);

  const pngBuffer = Buffer.concat([
    signature,
    createChunk("IHDR", ihdr),
    createChunk("IDAT", compressed),
    createChunk("IEND", Buffer.alloc(0)),
  ]);

  const outputPath = path.resolve(__dirname, "../../client/public/PTAlogo.png");
  fs.writeFileSync(outputPath, pngBuffer);
  console.log(`Generated 512x512 school logo icon at: ${outputPath}`);
};

generateSchoolLogoPng();