/** Photos shoppers take of products. Browser only. */

/** Sharp enough to read a package, small enough to send from a store. */
const MAX_EDGE = 1200;

/**
 * Shrinks the photo and redraws it. Redrawing also drops everything the phone
 * hides in the file, such as where it was taken: product photos are public.
 */
export async function preparePhoto(file: File): Promise<string> {
  // Read as a data: address, because the site's security rules block blob: ones.
  const original = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = original;
  await image.decode();
  const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx || !canvas.width) throw new Error("Couldn't open that photo");
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

/** Stores a prepared photo at an upload address from Convex. Returns its id. */
export async function storePhoto(photo: string, uploadUrl: string): Promise<string> {
  const bytes = Uint8Array.from(atob(photo.split(",")[1]), (c) => c.charCodeAt(0));
  const response = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: bytes });
  if (!response.ok) throw new Error(`Upload failed (${response.status})`);
  return (await response.json()).storageId;
}

export interface PackageDetails {
  name?: string;
  brand?: string;
  sizeText?: string;
}

/** What the package says it is. Null when it can't be read: a photo is still a photo. */
export async function readPackage(photo: string): Promise<PackageDetails | null> {
  try {
    const response = await fetch("/api/ml/read-package", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: photo }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) return null;
    const { name, brand, sizeText } = await response.json();
    return name ? { name, brand, sizeText } : null;
  } catch {
    return null;
  }
}
