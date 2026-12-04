import { fitWithin } from '../../domain/imageSize'

const QUALITY = 0.82

const encode = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY))

/** Verkleinert ein Foto im Browser auf WebP, ersatzweise JPEG. */
export async function resizeImage(file: Blob): Promise<Blob> {
  // Dreht Handyfotos gemäß ihren EXIF-Daten richtig herum.
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const canvas = document.createElement('canvas')
    Object.assign(canvas, fitWithin(bitmap.width, bitmap.height))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas nicht verfügbar')
    // JPEG kennt keine Transparenz, ohne Grundfarbe würde sie schwarz.
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    // Browser ohne WebP-Ausgabe liefern stillschweigend PNG.
    const webp = await encode(canvas, 'image/webp')
    const result = webp?.type === 'image/webp' ? webp : await encode(canvas, 'image/jpeg')
    if (!result) throw new Error('Bild konnte nicht umgewandelt werden')
    return result
  } finally {
    bitmap.close()
  }
}
