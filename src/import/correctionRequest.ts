/** Nachricht an die AI, wenn sich ihre Antwort nicht vollständig importieren ließ. */
export const correctionRequest = (problems: string[]) =>
  `Deine Antwort ließ sich nicht vollständig importieren:
${problems.map((problem) => `- ${problem}`).join('\n')}

Bitte schick das vollständige, korrigierte JSON mit allen Rezepten noch einmal, ohne Erklärtext.
`
