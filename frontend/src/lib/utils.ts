import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const patchAt = <T>(lista: T[], i: number, patch: Partial<T>) =>
  lista.map((x, k) => (k === i ? { ...x, ...patch } : x))

export const removeAt = <T>(lista: T[], i: number) => lista.filter((_, k) => k !== i)

// minúsculas e sem acento: para buscar e comparar nomes
export const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export const semTxt = (nome: string) => nome.replace(/\.txt$/, '')

export const IMAGENS_ACEITAS = 'image/png,image/jpeg,image/webp'

// Na vista 2.5D: o nome sugere se a área é um lugar aberto; a marca feita na área, quando existe, manda.
export const semParedesPeloNome = (nome: string) => /rua|p[áa]tio|jardim|quintal|floresta|mata|pra[çc]a|estrada|campo/i.test(nome)
export const temParedes = (a: { nome: string; paredes?: boolean }) => a.paredes ?? !semParedesPeloNome(a.nome)
