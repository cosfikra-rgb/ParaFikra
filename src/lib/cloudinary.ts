import { v2 as cloudinary } from "cloudinary";

let configured = false;

/** Configure from CLOUDINARY_URL (server only — never expose the secret). */
export function cloudinaryClient() {
  if (!configured) {
    const url = (process.env.CLOUDINARY_URL ?? "").trim();
    const m = url.match(/^cloudinary:\/\/([^:]+):([^@]+)@([^/?]+)/);
    if (!m) {
      throw new Error(
        "CLOUDINARY_URL invalide — format attendu: cloudinary://API_KEY:API_SECRET@CLOUD_NAME",
      );
    }
    cloudinary.config({
      cloud_name: m[3],
      api_key: m[1],
      api_secret: m[2],
      secure: true,
    });
    configured = true;
  }
  return cloudinary;
}

export const CLOUD_NAME =
  process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "uc21s70w";

const FOLDER = "parafikra/products";

/** Optimized delivery URL for a Cloudinary public id. */
export function cloudinaryUrl(publicId: string, width?: number): string {
  const cld = cloudinaryClient();
  return cld.url(publicId, {
    fetch_format: "auto",
    quality: "auto",
    ...(width ? { width, crop: "limit" } : {}),
    secure: true,
  });
}

/** Upload a buffer (e.g. from admin form) → optimized https URL. */
export async function uploadBuffer(
  buffer: Buffer,
  filename: string,
): Promise<{ url: string; publicId: string }> {
  const cld = cloudinaryClient();
  const publicId = `${FOLDER}/${filename.replace(/\.[a-z0-9]+$/i, "").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}-${Date.now().toString(36)}`;
  const result = await new Promise<any>((resolve, reject) => {
    cld.uploader
      .upload_stream(
        {
          public_id: publicId,
          folder: undefined, // public_id already contains the folder
          resource_type: "image",
          fetch_format: "auto",
          quality: "auto",
        },
        (error, result) => (error ? reject(error) : resolve(result)),
      )
      .end(buffer);
  });
  // Store an auto-optimized delivery URL (f_auto,q_auto baked in)
  const url = cld.url(result.public_id, {
    fetch_format: "auto",
    quality: "auto",
    secure: true,
  });
  return { url, publicId: result.public_id };
}

/** Re-upload a remote (or local-path) image to Cloudinary → optimized URL. */
export async function uploadFromUrl(
  sourceUrl: string,
  publicIdHint: string,
): Promise<{ url: string; publicId: string }> {
  const cld = cloudinaryClient();
  const publicId = `${FOLDER}/${publicIdHint.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}`;
  const result = await cld.uploader.upload(sourceUrl, {
    public_id: publicId,
    overwrite: false, // idempotent re-runs
    resource_type: "image",
  });
  const url = cld.url(result.public_id, {
    fetch_format: "auto",
    quality: "auto",
    secure: true,
  });
  return { url, publicId: result.public_id };
}
