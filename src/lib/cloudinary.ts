let _cloudinary: any = null;
let configured = false;

export const CLOUD_NAME =
  process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "yistclaf";

const FOLDER = "parafikra/products";

/** Configure from CLOUDINARY_URL (server only — never expose the secret). */
export function cloudinaryClient() {
  if (!_cloudinary || !configured) {
    let rawUrl = (process.env.CLOUDINARY_URL ?? "").trim();
    if (
      (rawUrl.startsWith('"') && rawUrl.endsWith('"')) ||
      (rawUrl.startsWith("'") && rawUrl.endsWith("'"))
    ) {
      rawUrl = rawUrl.slice(1, -1).trim();
    }

    // Match cloudinary://API_KEY:API_SECRET@CLOUD_NAME
    let m = rawUrl.match(/^cloudinary:\/\/([^:]+):([^@]+)@([^/?\s]+)/);
    if (!m && rawUrl.startsWith("cloudinary://")) {
      // If user forgot @CLOUD_NAME or has non-standard format
      const rest = rawUrl.slice("cloudinary://".length);
      const parts = rest.split(":");
      if (parts.length >= 2) {
        const apiKey = parts[0];
        const apiSecret = parts[1].split("@")[0].split("/")[0];
        rawUrl = `cloudinary://${apiKey}:${apiSecret}@${CLOUD_NAME}`;
        m = rawUrl.match(/^cloudinary:\/\/([^:]+):([^@]+)@([^/?\s]+)/);
      }
    }

    // Prevent cloudinary's internal auto-env URL crash if process.env.CLOUDINARY_URL has invalid URL format
    const originalEnv = process.env.CLOUDINARY_URL;
    delete process.env.CLOUDINARY_URL;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      _cloudinary = require("cloudinary").v2;
    } finally {
      if (originalEnv) process.env.CLOUDINARY_URL = originalEnv;
    }

    if (!m) {
      throw new Error(
        "CLOUDINARY_URL invalide — format attendu: cloudinary://API_KEY:API_SECRET@CLOUD_NAME",
      );
    }

    _cloudinary.config({
      cloud_name: m[3] || CLOUD_NAME,
      api_key: m[1],
      api_secret: m[2],
      secure: true,
    });
    configured = true;
  }
  return _cloudinary;
}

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
        (error: any, result: any) => (error ? reject(error) : resolve(result)),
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
