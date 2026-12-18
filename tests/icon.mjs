import sharp from "sharp";
for (const size of [192, 512])
  await sharp(
    Buffer.from(
      '<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#6c48ec" rx="120"/><path d="M62 195L256 94l194 101-194 102z" fill="white"/><path fill="none" stroke="white" stroke-width="34" stroke-linejoin="round" stroke-linecap="round" d="M85 283l171 89 171-89"/></svg>',
    ),
  )
    .resize(size)
    .png()
    .toFile("public/" + (size === 192 ? "small" : "icon") + ".png");
