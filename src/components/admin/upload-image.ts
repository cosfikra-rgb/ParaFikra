/**
 * Envoi d'images produits vers /api/upload, pensé pour les photos réelles
 * de la pharmacie : de gros PNG nommés par code produit (souvent 2 à 5 Mo).
 *
 * Deux protections :
 *  1. compression dans le navigateur (redimensionnement max 1600 px +
 *     conversion WebP) — le fichier envoyé pèse quelques centaines de Ko,
 *     sous toutes les limites d'hébergement ;
 *  2. lecture défensive de la réponse : si un proxy devant le site rejette
 *     l'envoi (ex. 413 « Request Entity Too Large » en texte brut), l'erreur
 *     affichée est lisible au lieu d'un « Unexpected token … is not valid
 *     JSON » incompréhensible.
 */

const MAX_DIMENSION = 1600;

async function compressImage(file: File): Promise<File> {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(
      1,
      MAX_DIMENSION / Math.max(bitmap.width, bitmap.height),
    );
    // Déjà petit et raisonnable : on envoie l'original.
    if (scale >= 1 && file.size <= 900 * 1024) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.85),
    );
    if (!blob || blob.size >= file.size) return file;
    const base = file.name.replace(/\.[a-z0-9]+$/i, "") || "image";
    return new File([blob], `${base}.webp`, { type: "image/webp" });
  } catch {
    return file;
  }
}

export async function uploadImages(files: FileList | File[]): Promise<string[]> {
  const list = Array.from(files);
  const prepared = await Promise.all(list.map(compressImage));
  const fd = new FormData();
  for (const f of prepared) fd.append("files", f);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    // Réponse non-JSON : typiquement un proxy (413, page d'erreur HTML…).
  }
  if (!res.ok) {
    if (json?.error) throw new Error(json.error);
    if (res.status === 413) {
      throw new Error(
        "Image trop lourde pour le serveur, même après compression. Réduisez la taille de l'image puis réessayez.",
      );
    }
    throw new Error(`Échec de l'envoi (HTTP ${res.status})`);
  }
  return (json?.urls ?? []) as string[];
}
