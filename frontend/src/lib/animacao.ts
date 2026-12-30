import { useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

gsap.registerPlugin(useGSAP)

export { gsap, useGSAP }

/** Quem pediu "reduzir movimento" no sistema não vê animação. */
export const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Anima só quando o valor muda depois que o componente já está na tela (abrir a página não conta). */
export function useAoMudar<T>(valor: T, animar: (antes: T) => void) {
  const anterior = useRef(valor)
  useGSAP(() => {
    const antes = anterior.current
    if (Object.is(antes, valor)) return
    anterior.current = valor
    if (!semMovimento()) animar(antes)
  }, { dependencies: [valor] })
}

/** Ficha treme quando algum status cai. */
export function useTremor<E extends HTMLElement>(status: { nome: string; valor_atual: number }[]) {
  const ref = useRef<E>(null)
  useAoMudar(status, (antes) => {
    const caiu = status.some((s) => antes.some((a) => a.nome === s.nome && s.valor_atual < a.valor_atual))
    if (caiu) gsap.fromTo(ref.current, { x: -9 }, { x: 0, duration: 0.6, ease: 'elastic.out(1, 0.2)', clearProps: 'transform' })
  })
  return ref
}
