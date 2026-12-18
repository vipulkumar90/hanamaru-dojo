import { useEffect, useSyncExternalStore } from 'react'
import type { Section } from './game/types'

export type Lang = 'en' | 'ja'
const KEY = 'hmd-lang'
const EVENT = 'hmd-language-change'

const ja = {
  'Change log': '変更記録', 'All': 'すべて', 'Edits': '編集', 'Deletes': '削除',
  'Created': '作成', 'Edited': '編集済み', 'Deleted': '削除済み', 'View details': '詳細を表示',
  'Load older': '以前の記録を読み込む', 'Try again': 'もう一度試す', 'Filter changes': '変更記録を絞り込む',
  'No changes recorded yet.': '変更記録はまだありません。',
  'No matching changes loaded. Try another filter or load older entries.': '該当する記録はありません。別の絞り込みを選ぶか、以前の記録を読み込んでください。',
  'Name': '名前', 'Color': '色', 'Score': '点数', 'Answer details': '各問の点数', 'No value': '記録なし', 'changed to': '変更後：',
  'Student PIN reset. No PIN values are recorded.': '受講者の暗証番号を再発行しました。暗証番号の値は記録されません。',
  'Sensei PIN changed. No PIN values are recorded.': '先生の暗証番号を変更しました。暗証番号の値は記録されません。',
  'This snapshot exceeded the size limit. Details are unavailable.': '記録のサイズが上限を超えたため、詳細を表示できません。',
  'Test {date} ({name})': 'テスト {date}（{name}）', 'Student {name}': '受講者 {name}', 'Sensei': '先生',
  'Bad log cursor': '記録の読み込み位置が正しくありません。画面を更新してください。',
  'Panel: Solid': 'パネル：通常', 'Panel: Glass': 'パネル：半透明', 'Panel: Hidden': 'パネル：非表示',
  'Scene: Live': '風景：動く', 'Scene: Still': '風景：静止', 'Scene: Off': '風景：なし',
  'Light / dark': 'ライト／ダーク', 'Language': '表示言語', 'Loading…': '読み込み中です…',
  'Today': '今日', 'History': '履歴', 'Students': '受講者', 'Compare': '比較', 'Main': 'メインメニュー', 'Sign out': 'ログアウト',
  'Welcome, sensei. Choose your PIN.': '先生、ようこそ。暗証番号を設定してください。',
  'Sensei PIN (6 to 12 digits)': '先生の暗証番号（数字6〜12桁）', 'Your PIN': '暗証番号',
  'Setup code (from whoever deployed the app)': '初期設定コード（管理者から受け取ったもの）',
  'Repeat PIN': '暗証番号をもう一度', 'Save PIN and start': '暗証番号を保存して始める', 'Open my board': '学習記録を開く',
  'Students: use the PIN your sensei gave you.': '受講者の方は、先生から受け取った暗証番号を入力してください。',
  'The two PINs do not match.': '暗証番号が一致しません。もう一度入力してください。',
  'Edit test': 'テストを編集', "Today's test": '今日のテスト', 'Date': '日付', 'Test format': 'テスト形式',
  'Add your students first': 'まず受講者を登録しましょう',
  'Each student gets a PIN to open their own board. You only do this once.': '受講者ごとに学習記録を開く暗証番号を発行します。登録は初回のみです。',
  'Add students': '受講者を登録', 'Absent today': '今日は欠席', 'Note for the class': 'クラスへのひとこと',
  'Absent': '欠席', '{name}: absent today': '{name}：今日は欠席',
  'Save changes': '変更を保存', 'Save and stamp': '保存してスタンプを押す', 'Saving…': '保存中です…', 'Cancel': 'キャンセル',
  'Tap a circle to score it. Speaking circles go 0, 1, 2 points.': '丸をタップして採点します。会話の点数は0、1、2点の順に切り替わります。',
  'Saved': '保存しました', 'Keep going': '一歩ずつ進みましょう', 'Level up: Lv {level} {title}': 'レベルアップ：レベル{level} {title}',
  'New: {name}': '新しい実績：{name}', 'Enter another test': '次のテストを入力', 'See history': '履歴を見る',
  'No tests yet': '最初のテストを待っています',
  'Scores you save on the Today screen appear here, where you can fix or delete them.': '「今日」で保存したテストがここに並びます。点数の確認や修正もできます。',
  'absent': '欠席', 'Edit': '編集', 'Delete for good': '完全に削除', 'Keep': '残す', 'Delete': '削除',
  'PIN changed.': '暗証番号を変更しました。', 'Your Hanamaru Dojo PIN, {name}: {pin}': '{name}さんの花丸道場の暗証番号：{pin}',
  'PIN for {name}. It is shown only now, so share it before leaving this screen.': '{name}さんの暗証番号です。この画面でのみ表示されます。画面を離れる前に共有してください。',
  'Share PIN': '暗証番号を共有', 'Done': '完了', 'Open board': '学習記録を開く', 'New PIN': '暗証番号を再発行',
  'Add a student': '受講者の名前', 'Add and make PIN': '登録して暗証番号を発行', 'Your current PIN': '現在の暗証番号',
  'New PIN entry': '新しい暗証番号', 'Change my PIN': '暗証番号を変更',
  'Compare {name}, latest {score}%': '{name}さんの進捗を比較、最新{score}％', 'Compare {name}, no scores yet': '{name}さんの進捗を比較、点数はまだありません',
  'One student is ready': '最初の受講者を登録しました', 'Add the second student to see their progress side by side.': 'もう一人を登録すると、二人の進捗を並べて確認できます。',
  'Student not found': '受講者が見つかりません', 'Back to students': '受講者一覧へ戻る',
  '{name}, your board is ready': '{name}さん、学習記録の準備ができました',
  'After the first test, your level, trend and first stamp land here.': '最初のテストを終えると、レベルや点数の変化がここに表示されます。スタンプも少しずつ集めていきましょう。',
  'Level': 'レベル', 'Level {level} {title}': 'レベル{level} {title}', 'Dismiss level notice': 'レベルアップのお知らせを閉じる',
  'XP to next level': '次のレベルまでの経験値', ', {xp} to level {level}': '、レベル{level}まであと{xp} XP', ', top level': '、最高レベルです',
  'Last test {total}/{max}': '最新のテスト {total}/{max}', 'Score trend': '点数の変化', 'Chart view': 'グラフの表示',
  'Total': '合計', 'Kanji': '漢字', 'Vocabulary': '語彙', 'Speaking': '会話', 'Partner': '学習仲間', 'Vocabulary Test': '語彙テスト',
  '{name}: {section} score over time': '{name}さんの{section}の推移', 'Ringed dot is your best.': '二重丸の点が自己最高点です。',
  'Dotted line is your partner.': '点線は学習仲間の点数です。', 'Friendly rivalry': '学習仲間と切磋琢磨', 'You': 'あなた',
  'Lv {level} · {xp} XP': 'レベル{level}・{xp} XP', 'Head to head:': '対戦成績：', '{w} won, {t} tied, {l} lost.': '{w}勝 {t}分 {l}敗です。',
  '{gap} XP behind. Improvement earns extra XP, so one strong test can close it.': 'あと{gap} XPです。点数が伸びると追加のXPが入り、差を縮められます。',
  'You lead on XP. Your partner is close behind.': 'XPでリードしています。学習仲間と一緒に続けましょう。',
  'Stamps': 'スタンプ', 'No stamp yet': 'スタンプはこれからです', 'Achievements': '実績', '{earned} of {total}': '{total}個中{earned}個',
  '{description}. Earned {date}': '{description}（{date}獲得）',
  'Once two students are here, their progress can be viewed together.': '二人の登録がそろうと、それぞれの歩みを並べて確認できます。',
  'Go to students': '受講者一覧へ', 'Progress over attended tests.': '出席したテストの進捗です。',
  'Showing the first two active students.': '登録順に最初の二人を表示しています。', 'Compare section': '比較する項目', '% of max': '満点に対する割合（％）',
  'No scores': '点数はまだありません', ' pts': '点', 'points': '点', 'percentage points': 'パーセントポイント',
  '{section} {unit} for {names}': '{names}の{section}（{unit}）', 'percent of each test maximum': '各テストの満点に対する割合',
  'No {section} scores yet. The first attended test starts the comparison.': '{section}の点数はまだありません。最初のテストから比較が始まります。',
  "Legend values are each student's latest attended score. Missing tests have no marker.": '凡例には各受講者の最新の点数を表示します。欠席したテストには点を表示しません。',
  'Recent direction': '最近の傾向', 'Awaiting 3 tests': 'テスト3回分を待っています', 'up': '上昇', 'flat': '横ばい', 'down': '下降',
  '{section} {direction} ({change} percentage points) over the last 3 attended tests.': '直近3回の出席したテストでは、{section}は{direction}（{change}パーセントポイント）です。',
  'Three attended tests will show a direction.': 'テスト3回分がそろうと傾向がわかります。',
  'Latest {latest}% · personal best {best}%': '最新{latest}％・自己最高{best}％', ' · at personal best': '・自己最高と同じです',
  ' · {gap} percentage points below best': '・自己最高まであと{gap}パーセントポイントです',
  'Gap over time': '点差の変化', '{a} minus {b}, in {unit}. Zero means equal scores.': '{a}さんから{b}さんを引いた点差（{unit}）です。0は同点です。',
  'Gap': '点差', 'Score gap: {a} minus {b}': '点差：{a}さんから{b}さんを引いた値',
  'Across tests attended together: {caption}.': '二人とも出席したテストでは、{caption}。',
  'getting closer': '点差が縮まっています', 'gap widening': '点差が広がっています', 'level': '点差はほぼ変わりません',
  'Two tests attended together will show how the gap is changing.': '二人とも出席したテストが2回そろうと、点差の変化がわかります。',
  'Section strengths': '項目ごとの得意分野', "Average percentage of each section's maximum, over attended tests.": '出席したテストの、各項目の満点に対する平均の割合です。',
  'Head to head': 'テストごとの比較', "{section}. Progress compares each student's change from their own previous attended test, in percentage points.": '{section}の比較です。伸び幅は、それぞれの前回の点数からの変化をパーセントポイントで比べます。',
  'No tests yet. Save the first test on Today to begin.': 'テストはまだありません。「今日」で最初のテストを保存しましょう。',
  'Not recorded': '未記録', 'Difference ({a} − {b}):': '点差（{a} − {b}）：',
  'Progress comparison needs a previous score for both.': '伸び幅の比較には、二人とも前回の点数が必要です。',
  'Equal change vs previous tests.': '前回からの伸び幅は同じです。', 'Stronger change vs previous: {name}.': '前回からの伸び幅が大きいのは{name}さんです。',
  '{name}, {section} item {item}: {value} of {max} points': '{name}、{section}の{item}問目：{max}点中{value}点',
  'Hanamaru stamp, 90% or more': '花丸スタンプ、90％以上', 'Double circle stamp, 70% or more': '二重丸スタンプ、70％以上', 'Circle stamp, 50% or more': '丸スタンプ、50％以上',
  'First Steps': 'はじめの一歩', 'Complete your first test': '最初のテストを終えました',
  'Section Sweep': 'ひとつの満点', 'Full marks in any section': 'いずれかの項目で満点を取りました',
  'Flawless': '全問正解', 'Perfect score on a whole test': 'テスト全体で満点を取りました',
  'All-Rounder': 'バランスの達人', 'Score 70%+ in every section': 'すべての項目で70％以上を取りました',
  'Personal Best': '自己最高', 'Beat your own highest total': '合計点の自己最高を更新しました',
  'On the Rise': '着実な上達', 'Improve three tests in a row': '3回連続で点数が伸びました',
  'Comeback': '巻き返し', 'Gain 3+ points right after a drop': '点数が下がった次のテストで3点以上伸びました',
  'Friendly Win': 'うれしい一勝', 'Outscore your partner in a test': '学習仲間の点数を上回りました',
  'Dead Heat': 'よき好敵手', 'Tie with your partner': '学習仲間と同点でした',
  'Regular': '継続の力', 'Attend three tests in a row': '3回連続でテストに参加しました',
  'Five Tests': '5回の積み重ね', 'Complete 5 tests': 'テストを5回終えました', 'Ten Tests': '10回の積み重ね', 'Complete 10 tests': 'テストを10回終えました',
  '{n} perfect sections': '{n}項目で満点', 'Beat last time': '前回の点数を更新', 'Beat partner': '学習仲間の点数を更新', '{n}-test streak': 'テスト{n}回連続参加',
  'Something went wrong': '処理できませんでした。もう一度お試しください。', 'Network error': '通信できませんでした。接続を確認してもう一度お試しください。',
  'Too many tries. Wait a few minutes.': '試行回数が多すぎます。数分待ってからお試しください。', 'Wrong PIN': '暗証番号を確認してください。',
  'Unknown student': '受講者が見つかりません。画面を更新してください。', 'Bad date': '日付を確認してください。', 'Unknown template': 'テスト形式が見つかりません。画面を更新してください。',
  'Bad score': '点数を確認して、もう一度保存してください。', 'Bad detail': '各問の点数を確認してください。', 'Not found': '見つかりません。画面を更新してください。',
  'JSON only': '送信できませんでした。画面を更新してお試しください。', 'Bad JSON': '送信できませんでした。画面を更新してお試しください。',
  'Already set up': '初期設定は完了しています。ログインしてください。', 'Wrong setup code': '初期設定コードを確認してください。',
  'PIN must be 6-12 digits': '暗証番号は数字6〜12桁で入力してください。', 'Pick a different PIN': '別の暗証番号を選んでください。',
  'Setup first': '先に初期設定を行ってください。', 'Not signed in': 'もう一度ログインしてください。', 'Sensei only': '先生のアカウントでログインしてください。',
  'Name needed': '名前を入力してください。', 'Current PIN is wrong': '現在の暗証番号を確認してください。', 'Server error': 'サーバーで処理できませんでした。少し待ってからお試しください。',
} as const

export type TranslationKey = keyof typeof ja
export const dictionaries: Record<Lang, Record<TranslationKey, string>> = {
  en: { ...Object.fromEntries(Object.keys(ja).map((key) => [key, key])) as Record<TranslationKey, string>, 'New PIN entry': 'New PIN' }, ja,
}

export function getLang(): Lang {
  if (fallbackLang) return fallbackLang
  try { const saved = localStorage.getItem(KEY); if (saved === 'ja' || saved === 'en') return saved } catch { if (fallbackLang) return fallbackLang }
  return typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('ja') ? 'ja' : 'en'
}

export function setLang(lang: Lang) {
  try { localStorage.setItem(KEY, lang); fallbackLang = undefined } catch { fallbackLang = lang }
  document.documentElement.lang = lang
  window.dispatchEvent(new Event(EVENT))
}

let fallbackLang: Lang | undefined
const snapshot = getLang
const subscribe = (listener: () => void) => {
  const onStorage = () => { fallbackLang = undefined; listener() }
  window.addEventListener(EVENT, listener)
  window.addEventListener('storage', onStorage)
  return () => { window.removeEventListener(EVENT, listener); window.removeEventListener('storage', onStorage) }
}

export function t(key: TranslationKey, params: Record<string, string | number> = {}): string {
  return dictionaries[snapshot()][key].replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match))
}

export function useLang() {
  const lang = useSyncExternalStore(subscribe, snapshot, () => 'en' as Lang)
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  return { lang, setLang, t }
}

export function sectionLabel(section: Pick<Section, 'key' | 'label'>): string {
  const labels: Record<string, TranslationKey> = { kanji: 'Kanji', vocab: 'Vocabulary', vocabulary: 'Vocabulary', speaking: 'Speaking' }
  return snapshot() === 'ja' && labels[section.key] ? t(labels[section.key]) : section.label
}

export const templateName = (name: string) => name === 'Vocabulary Test' ? t(name) : name

export function errorText(error: string): string {
  if (!error) return ''
  if (error in ja) return t(error as TranslationKey)
  if (error.startsWith('Bad score for ')) return t('Bad score')
  if (/fetch|network|load failed/i.test(error)) return t('Network error')
  return t('Something went wrong')
}

export function bonusLabel(label: string): string {
  const perfect = /^(\d+) perfect sections?$/.exec(label)
  const streak = /^(\d+)-test streak$/.exec(label)
  if (perfect) return snapshot() === 'en' ? label : t('{n} perfect sections', { n: perfect[1] })
  if (streak) return t('{n}-test streak', { n: streak[1] })
  return label in ja ? t(label as TranslationKey) : label
}
