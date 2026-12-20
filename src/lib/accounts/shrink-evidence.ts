/** Shrink the file while keeping the same pixel width and height. */
export async function shrinkEvidenceImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose a picture.");
  }

  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return file;
  }
  context.drawImage(bitmap, 0, 0);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/webp", 0.84);
  });
  if (!blob || blob.size >= file.size) return file;

  const base = file.name.replace(/\.[^.]+$/, "") || "evidence";
  return new File([blob], `${base}.webp`, { type: "image/webp" });
}
