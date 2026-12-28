// Solo importazioni per nome: "import *" legge tutto il modulo di sistema e puo' bloccare la pagina
import { LocalStorage } from '@zos/storage'

// La memoria dell'orologio non deve mai bloccare l'app: se non risponde si usa quella temporanea
const temp = {}
let real = null
let tried = false
export let storeError = ''

const open = () => {
  if (tried) return real
  tried = true
  try {
    real = new LocalStorage()
  } catch (e) {
    storeError = 'memoria ' + e
  }
  return real
}

export const load = (key) => {
  try {
    const s = open()
    const v = s ? s.getItem(key) : temp[key]
    return v ? JSON.parse(v) : null
  } catch (e) {
    storeError = 'lettura ' + e
    return temp[key] ? JSON.parse(temp[key]) : null
  }
}

export const save = (key, value) => {
  const v = value === null ? '' : JSON.stringify(value)
  temp[key] = v
  try {
    const s = open()
    if (s) s.setItem(key, v)
  } catch (e) {
    storeError = 'scrittura ' + e
  }
}

// Appunti che servono solo mentre l'app e' aperta: condivisi tra le pagine, senza toccare la memoria
const shared = () => {
  try {
    const data = getApp()._options.globalData
    if (!data.notes) data.notes = {}
    return data.notes
  } catch (e) {
    return temp
  }
}
export const recall = (key) => shared()[key]
export const note = (key, value) => {
  shared()[key] = value
}
