/**
 * Simple icon generator for A11y Tree Inspector
 * Run with: bun run scripts/generate-icons.ts
 */

import { writeFileSync } from "fs";

// Simple PNG generator (creates basic colored squares with tree design)
function createSimplePNG(size: number): Buffer {
  // PNG header
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const width = size;
  const height = size;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.writeUInt8(8, 8); // bit depth
  ihdr.writeUInt8(6, 9); // color type (RGBA)
  ihdr.writeUInt8(0, 10); // compression
  ihdr.writeUInt8(0, 11); // filter
  ihdr.writeUInt8(0, 12); // interlace

  const ihdrChunk = createChunk("IHDR", ihdr);

  // Create image data
  const pixels = Buffer.alloc(width * height * 4);

  // Fill with background color (#4285f4 = R:66, G:133, B:244)
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = 66;     // R
    pixels[i + 1] = 133; // G
    pixels[i + 2] = 244; // B
    pixels[i + 3] = 255; // A
  }

  // Draw simple tree shape
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);

  // Tree trunk (brown)
  for (let y = centerY; y < centerY + height * 0.25; y++) {
    for (let x = centerX - width * 0.06; x < centerX + width * 0.06; x++) {
      if (y >= 0 && y < height && x >= 0 && x < width) {
        const idx = (y * width + x) * 4;
        pixels[idx] = 139;
        pixels[idx + 1] = 69;
        pixels[idx + 2] = 19;
        pixels[idx + 3] = 255;
      }
    }
  }

  // Tree foliage (green circles)
  const treeColor = { r: 52, g: 168, b: 83 };
  const foliageRadius = Math.floor(width * 0.15);

  function drawCircle(cx: number, cy: number, r: number, color: typeof treeColor) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
        if (dist <= r && y >= 0 && y < height && x >= 0 && x < width) {
          const idx = (y * width + x) * 4;
          pixels[idx] = color.r;
          pixels[idx + 1] = color.g;
          pixels[idx + 2] = color.b;
          pixels[idx + 3] = 255;
        }
      }
    }
  }

  const offsetX = Math.floor(width * 0.2);
  const offsetY = Math.floor(height * 0.2);
  const scale = width / 128;

  // Draw foliage circles
  drawCircle(
    offsetX + Math.floor(40 * scale),
    offsetY + Math.floor(50 * scale),
    Math.floor(20 * scale),
    treeColor
  );
  drawCircle(
    offsetX + Math.floor(60 * scale),
    offsetY + Math.floor(40 * scale),
    Math.floor(22 * scale),
    treeColor
  );
  drawCircle(
    offsetX + Math.floor(80 * scale),
    offsetY + Math.floor(50 * scale),
    Math.floor(20 * scale),
    treeColor
  );
  drawCircle(
    offsetX + Math.floor(60 * scale),
    offsetY + Math.floor(60 * scale),
    Math.floor(18 * scale),
    treeColor
  );

  // Draw accessibility person (white)
  const personColor = { r: 255, g: 255, b: 255 };
  drawCircle(
    offsetX + Math.floor(60 * scale),
    offsetY + Math.floor(75 * scale),
    Math.floor(8 * scale),
    personColor
  );

  // Person body (simple triangle)
  const bodyY = offsetY + Math.floor(75 * scale);
  const bodyX = offsetX + Math.floor(60 * scale);
  const bodySize = Math.floor(10 * scale);

  for (let dy = 0; dy < bodySize; dy++) {
    const widthAtY = Math.floor(bodySize * (1 - dy / bodySize));
    for (let dx = -widthAtY; dx <= widthAtY; dx++) {
      const x = bodyX + dx;
      const y = bodyY + dy;
      if (y >= 0 && y < height && x >= 0 && x < width) {
        const idx = (y * width + x) * 4;
        pixels[idx] = personColor.r;
        pixels[idx + 1] = personColor.g;
        pixels[idx + 2] = personColor.b;
        pixels[idx + 3] = 255;
      }
    }
  }

  // Compress image data (simple deflate-like compression)
  // For simplicity, we'll use a basic compression
  const imageData = compressImageData(pixels, width);

  const idatChunk = createChunk("IDAT", imageData);

  // IEND chunk
  const iendChunk = createChunk("IEND", Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function createChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const typeBuffer = Buffer.from(type, "ascii");
  const crc = calculateCRC(Buffer.concat([typeBuffer, data]));

  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc, 0);

  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

function calculateCRC(data: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let j = 0; j < 8; j++) {
      if (crc & 1) {
        crc = (crc >>> 1) ^ 0xedb88320;
      } else {
        crc = crc >>> 1;
      }
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function compressImageData(data: Buffer, width: number): Buffer {
  // Simple compression: filter type 0 (None) + raw data
  const height = data.length / (width * 4);
  const result = Buffer.alloc(data.length + height);

  let inputOffset = 0;
  let outputOffset = 0;

  for (let row = 0; row < height; row++) {
    result[outputOffset++] = 0; // Filter type 0 (None)
    data.copy(result, outputOffset, inputOffset, inputOffset + width * 4);
    inputOffset += width * 4;
    outputOffset += width * 4;
  }

  return result;
}

// Generate icons
console.log("Generating icons...");

const sizes = [16, 48, 128];
const assetsDir = new URL("../assets/", import.meta.url);

for (const size of sizes) {
  const png = createSimplePNG(size);
  const filename = `icon${size}.png`;
  const filepath = new URL(filename, assetsDir);

  writeFileSync(filepath, png);
  console.log(`Created ${filename}`);
}

console.log("Icons generated successfully!");
