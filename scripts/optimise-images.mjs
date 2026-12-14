import sharp from "sharp";
import fs from "node:fs/promises";
import path from "node:path";
import { constants as fsConstants } from "node:fs";

const inputDirs = ["photos-alentours", "photos-gite"];
const outputDir = "../gite-au-fil-de-leau-photos-optimised-final";

let totalOriginal = 0;
let totalOptimised = 0;
let imageCount = 0;

async function optimiseImages(input, output) {
  const entries = await fs.readdir(input, { withFileTypes: true });

  for (const entry of entries) {
    const inputPath = path.join(input, entry.name);
    const outputPath = path.join(output, entry.name);

    if (entry.isDirectory()) {
      await fs.mkdir(outputPath);
      await optimiseImages(inputPath, outputPath);
      continue;
    }

    if (!entry.isFile()) {
      throw new Error(`Unsupported file type: ${inputPath}`);
    }

    const isJpeg = /\.(jpg|jpeg)$/i.test(entry.name);
    const isPng = /\.png$/i.test(entry.name);

    if (!isJpeg && !isPng) {
      await fs.copyFile(inputPath, outputPath, fsConstants.COPYFILE_EXCL);
      continue;
    }

    const original = await fs.stat(inputPath);

    const isAerialView = entry.name.startsWith(
      "gite-au-fil-de-leau-vue-alentours-",
    );

    const image = sharp(inputPath).autoOrient();

    if (!isAerialView) {
      image.resize(1920, 1920, {
        fit: "inside",
        withoutEnlargement: true,
      });
    }

    let optimised;
    let finalPath = outputPath;

    if (isJpeg) {
      optimised = await image
        .jpeg({
          quality: 85,
          mozjpeg: true,
        })
        .toBuffer();
    } else {
      finalPath = outputPath.replace(/\.png$/i, ".webp");

      optimised = await image
        .webp({
          quality: isAerialView ? 90 : 85,
          effort: 6,
        })
        .toBuffer();
    }

    if (isJpeg && optimised.length >= original.size) {
      await fs.copyFile(inputPath, finalPath, fsConstants.COPYFILE_EXCL);
    } else {
      await fs.writeFile(finalPath, optimised, { flag: "wx" });
    }

    const result = await fs.stat(finalPath);

    totalOriginal += original.size;
    totalOptimised += result.size;
    imageCount++;

    console.log(
      `${inputPath}: ${(original.size / 1024).toFixed(0)} KB → ${(result.size / 1024).toFixed(0)} KB`,
    );
  }
}

// Stop if the destination folder already exists.
await fs.mkdir(outputDir);

for (const folder of inputDirs) {
  const input = path.join("public", folder);
  const output = path.join(outputDir, folder);

  await fs.mkdir(output);
  await optimiseImages(input, output);
}

const saved = totalOriginal - totalOptimised;
const percentage = totalOriginal ? (saved / totalOriginal) * 100 : 0;

console.log("\nImage optimisation complete.");
console.log(`Images processed: ${imageCount}`);
console.log(`Original size: ${(totalOriginal / 1024 ** 2).toFixed(2)} MB`);
console.log(`Optimised size: ${(totalOptimised / 1024 ** 2).toFixed(2)} MB`);
console.log(`Storage saved: ${(saved / 1024 ** 2).toFixed(2)} MB`);
console.log(`Reduction: ${percentage.toFixed(1)}%`);
