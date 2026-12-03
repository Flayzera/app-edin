import { formatCents } from './money'

export function nameKey(name: string) {
  return name.trim().toLocaleLowerCase('pt-BR')
}

export function foldName(name: string) {
  return name
    .trim()
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '')
}

function editDistance(left: string, right: string) {
  const prev = Array.from({ length: right.length + 1 }, (_, index) => index)
  const next = Array.from({ length: right.length + 1 }, () => 0)
  for (let row = 1; row <= left.length; row++) {
    next[0] = row
    for (let column = 1; column <= right.length; column++) {
      const cost = left[row - 1] === right[column - 1] ? 0 : 1
      next[column] = Math.min(next[column - 1] + 1, prev[column] + 1, prev[column - 1] + cost)
    }
    for (let column = 0; column <= right.length; column++) prev[column] = next[column]
  }
  return prev[right.length]
}

export function namesTooClose(leftName: string, rightName: string) {
  const left = foldName(leftName)
  const right = foldName(rightName)
  if (!left || !right) return false
  if (left === right) return true
  const [shorter, longer] = left.length <= right.length ? [left, right] : [right, left]
  if (shorter.length >= 2 && longer.includes(shorter)) return true
  if (shorter.length >= 4 && editDistance(left, right) <= (shorter.length >= 8 ? 2 : 1)) return true
  return false
}

export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) return digits
  if (digits.length === 10 || digits.length === 11) return `55${digits}`
  return null
}

export function formatPhone(phone: string) {
  const local = phone.startsWith('55') ? phone.slice(2) : phone
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`
  return phone
}

export function chargeLink(phone: string, cents: number) {
  const text = `Oi, aqui é do Pires Bar. Ficou em aberto ${formatCents(cents)}.`
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
}
