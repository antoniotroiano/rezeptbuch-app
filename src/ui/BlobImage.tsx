import { useEffect, useRef } from 'react'

interface BlobImageProps {
  blob: Blob
  alt: string
  className?: string
  /** Für Listen: erst dekodieren, wenn das Bild in Sichtweite kommt. */
  lazy?: boolean
}

/** Zeigt ein Bild aus dem Speicher und gibt die Objekt-URL wieder frei. */
export function BlobImage({ blob, alt, className, lazy }: BlobImageProps) {
  const image = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const url = URL.createObjectURL(blob)
    if (image.current) image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [blob])

  return (
    <img
      ref={image}
      alt={alt}
      className={className}
      loading={lazy ? 'lazy' : undefined}
      decoding={lazy ? 'async' : undefined}
    />
  )
}
