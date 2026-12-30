const MAX_SIZE: number = 1200;

/**
 * Riduce una foto prima di caricarla: quelle dei telefoni pesano diversi MB e ogni cliente scarica tutto il menu
 */
export async function resizePicture(file: Blob): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIZE / Math.max(image.width, image.height));

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));

  // Il formato JPEG non ha trasparenza: senza sfondo diventerebbe nera
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob == null) ? reject(new Error('Image not converted')) : resolve(blob), 'image/jpeg', 0.85));
}
