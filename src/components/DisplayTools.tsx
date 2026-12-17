import { THEME_KEY } from '../api'
import { useLang } from '../i18n'
import { useSyncExternalStore } from 'react'
import { nextPreference, readPreference, savePreference, SCENE_EVENT } from '../scene/helpers'

const subscribe = (update: () => void) => {
  window.addEventListener(SCENE_EVENT, update)
  window.addEventListener('storage', update)
  return () => { window.removeEventListener(SCENE_EVENT, update); window.removeEventListener('storage', update) }
}

export function DisplayTools() {
  const { lang, setLang, t } = useLang()
  const scene = useSyncExternalStore(subscribe, readPreference, () => 'live' as const)
  const cycleScene = () => {
    savePreference(nextPreference(scene))
    window.dispatchEvent(new Event(SCENE_EVENT))
  }
  const flip = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem(THEME_KEY, next) } catch { /* theme still works */ }
  }
  return <div className="tools">
    <button className="link" lang={lang === 'en' ? 'ja' : 'en'} aria-label={`${t('Language')}: ${lang === 'en' ? '日本語' : 'English'}`} onClick={() => setLang(lang === 'en' ? 'ja' : 'en')}>{lang === 'en' ? '日本語' : 'English'}</button>
    <button className="link" onClick={flip}>{t('Light / dark')}</button>
    <button className="link scene-control" onClick={cycleScene}>{t(scene === 'live' ? 'Scene: Live' : scene === 'still' ? 'Scene: Still' : 'Scene: Off')}</button>
  </div>
}
