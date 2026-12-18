import { fileTypeFromBuffer } from "file-type";
export async function inspect(blob, path, url, secret, send = fetch) {
  if (
    !blob.size ||
    blob.size > 10485760 ||
    !secret ||
    new URL(url).protocol !== "https:"
  )
    return false;
  const detected = await fileTypeFromBuffer(
    new Uint8Array(await blob.arrayBuffer()),
  );
  if (
    !detected ||
    !path.endsWith("." + detected.ext) ||
    detected.mime !== blob.type
  )
    return false;
  const res = await send(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(20000),
    headers: {
      Authorization: "Bearer " + secret,
      "Content-Type": "application/octet-stream",
    },
    body: blob,
  });
  return res.ok && (await res.json()).clean === true;
}
