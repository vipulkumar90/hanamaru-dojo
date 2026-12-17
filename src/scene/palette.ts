import type { Mood } from './helpers'

export const palettes = {
  dusk: {
    sky: ['#a34f66', '#e97d79', '#ffa16b', '#f9c080'],
    water: ['#e99b86', '#ad747e'], light: '#ffdc98',
    mountains: ['#b87987', '#8d7189', '#655d78'],
    forest: '#535268', bank: '#6a586b', rock: '#51495e', ink: '#242a40', bark: '#77515f',
    flowers: ['#e98289', '#f39a9c', '#ffc0ae', '#f7aca2'], mist: '#ffd6b2',
  },
  night: {
    sky: ['#09172f', '#112a4b', '#205374', '#448298'],
    water: ['#28677f', '#153b56'], light: '#f3dfaa',
    mountains: ['#42768d', '#2b607b', '#1e4966'],
    forest: '#143b54', bank: '#1b3d53', rock: '#122b42', ink: '#0d1c2e', bark: '#455064',
    flowers: ['#b87494', '#d793aa', '#efb1bb', '#f3bbc0'], mist: '#8bb6bd',
  },
} satisfies Record<Mood, object>

export type Palette = typeof palettes[Mood]
