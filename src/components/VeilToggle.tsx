import { useEffect, useSyncExternalStore } from 'react'
import { useLang } from '../i18n'
import { nextVeil, readVeil, saveVeil, VEIL_EVENT, type Veil } from '../scene/helpers'

const subscribe = (update: () => void) => {
  addEventListener(VEIL_EVENT, update); addEventListener('storage', update)
  return () => { removeEventListener(VEIL_EVENT, update); removeEventListener('storage', update) }
}
const LABEL = { solid: 'Panel: Solid', glass: 'Panel: Glass', hidden: 'Panel: Hidden' } as const

/** Floating control, outside the faded foreground so it stays reachable in every mode. */
export function VeilToggle() {
  const { t } = useLang()
  const veil: Veil = useSyncExternalStore(subscribe, readVeil, () => 'solid' as const)
  useEffect(() => { document.documentElement.dataset.veil = veil }, [veil])
  return <button className="veil-toggle" onClick={() => { saveVeil(nextVeil(veil)); dispatchEvent(new Event(VEIL_EVENT)) }}>{t(LABEL[veil])}</button>
}
