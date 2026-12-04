/** Verbindet Klassennamen und lässt leere weg. */
export const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ')
