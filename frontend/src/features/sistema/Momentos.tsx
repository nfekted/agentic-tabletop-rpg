import { useEffect, useRef, useState } from 'react'
import { Swords } from 'lucide-react'
import { D20 } from '@/components/D20'
import { useSessao, useTurno } from '@/hooks/queries'
import { gsap, semMovimento, useGSAP } from '@/lib/animacao'
import { parseTags } from '@/lib/tags'
import type { Fala } from '@/lib/types'

type Momento = { id: number; titulo: string; texto: string; combate?: boolean }

function Cartaz({ momento, onFim }: { momento: Momento; onFim: () => void }) {
  const fundo = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    gsap.timeline({ onComplete: onFim })
      .from(fundo.current, { opacity: 0, duration: 0.2 })
      .from('[data-selo]', { scale: 2.5, rotation: -20, opacity: 0, duration: 0.45, ease: 'back.out(1.6)' }, 0)
      .to(fundo.current, { opacity: 0, duration: 0.35 }, '+=1.1')
  }, { scope: fundo })

  // não captura cliques: dá para continuar jogando por baixo
  return (
    <div ref={fundo} className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-black/55" aria-hidden>
      <div data-selo className="papel flex max-w-sm -rotate-2 flex-col items-center gap-2 rounded-sm px-12 py-8 text-center">
        {momento.combate ? <Swords className="size-20 text-(--carimbo)" /> : <D20 className="size-24 text-(--cor-duvida)" />}
        <p className="font-heading text-4xl font-bold">{momento.titulo}</p>
        <p className="font-hand text-3xl">{momento.texto}</p>
      </div>
    </div>
  )
}

// Cartazes de mesa: começo de combate e personagem com uma pergunta para o mestre.
export function Momentos() {
  const { data: turno } = useTurno()
  const { data: sessao } = useSessao()
  const [momento, setMomento] = useState<Momento | null>(null)
  const emCombate = turno && !!turno.turno?.em_andamento
  const combateAntes = useRef(emCombate)
  const falasAntes = useRef<Record<string, Fala>>(undefined)
  const contador = useRef(0)

  const mostrar = (m: Omit<Momento, 'id'>) => {
    if (!semMovimento()) setMomento({ ...m, id: ++contador.current })
  }

  // a primeira carga (undefined → dados) só registra o estado: nada acabou de acontecer
  useEffect(() => {
    if (combateAntes.current === false && emCombate) mostrar({ titulo: 'Combate!', texto: 'Rolem a iniciativa.', combate: true })
    combateAntes.current = emCombate
  }, [emCombate])

  const falas = sessao?.ultima_fala
  useEffect(() => {
    const antes = falasAntes.current
    falasAntes.current = falas
    if (!antes || !falas) return
    const quem = Object.entries(falas)
      .filter(([nome, f]) => f.seq > (antes[nome]?.seq ?? 0) && parseTags(f.texto).some((s) => s.tipo === 'duvida'))
      .map(([nome]) => nome)
    if (quem.length) mostrar({ titulo: 'Pergunta!', texto: `${quem.join(' e ')} quer saber algo.` })
  }, [falas])

  if (!momento) return null
  return <Cartaz key={momento.id} momento={momento} onFim={() => setMomento(null)} />
}
