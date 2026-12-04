import { useMemo } from 'react'
import { isHashtagLine, parseSteps } from '../../domain/recipeDraft'
import { Preview } from './Preview'
import styles from './Preview.module.css'

export function StepPreview({ text }: { text: string }) {
  const steps = useMemo(() => parseSteps(text), [text])
  const skipped = text.split('\n').filter(isHashtagLine).length
  if (steps.length === 0 && skipped === 0) return null

  return (
    <Preview
      label="Erkannte Schritte"
      summary={
        <>
          {steps.length === 1 ? '1 Schritt' : `${steps.length} Schritte`} erkannt
          {skipped > 0 &&
            `, ${skipped === 1 ? '1 Hashtag-Zeile' : `${skipped} Hashtag-Zeilen`} ausgelassen`}
        </>
      }
    >
      <ol className={styles.steps}>
        {steps.map((step, index) => (
          <li key={index}>{step}</li>
        ))}
      </ol>
    </Preview>
  )
}
