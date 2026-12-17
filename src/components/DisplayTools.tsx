import { THEME_KEY } from '../api'
import { useLang } from '../i18n'

export function DisplayTools() {
  const { lang, setLang, t } = useLang()
  const flip = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem(THEME_KEY, next) } catch { /* theme still works */ }
  }
  return <div className="tools">
    <button className="link" lang={lang === 'en' ? 'ja' : 'en'} aria-label={`${t('Language')}: ${lang === 'en' ? '日本語' : 'English'}`} onClick={() => setLang(lang === 'en' ? 'ja' : 'en')}>{lang === 'en' ? '日本語' : 'English'}</button>
    <button className="link" onClick={flip}>{t('Light / dark')}</button>
  </div>
}
