import { useRef } from 'react'
import { Plus } from 'lucide-react'
import { useJogadores, useSessao } from '@/hooks/queries'
import { gsap, semMovimento, useGSAP } from '@/lib/animacao'
import { useUi } from '@/lib/ui-context'
import { ComNarracao } from './ComNarracao'
import { JogadorCard } from './JogadorCard'

export function Mesa() {
  const { data: jogadores = [], isLoading } = useJogadores()
  const { data: sessao } = useSessao()
  const { abrir } = useUi()
  const grade = useRef<HTMLDivElement>(null)

  // as fichas são distribuídas na mesa, uma a uma
  useGSAP(() => {
    if (!jogadores.length || semMovimento()) return
    gsap.from('[data-carta]', {
      x: -40, y: -30, rotation: -8, opacity: 0, duration: 0.45, ease: 'back.out(1.4)', stagger: 0.08, clearProps: 'all',
    })
  }, { scope: grade, dependencies: [jogadores.length > 0] })

  return (
    <ComNarracao>
      <div ref={grade} className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-x-5 gap-y-3">
        {jogadores.map((j) => (
          <JogadorCard key={j.nome} jogador={j} fala={sessao?.ultima_fala[j.nome]} />
        ))}
        <button
          onClick={() => abrir({ tipo: 'novo-jogador' })}
          className="row-span-2 flex min-h-32 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <Plus className="size-6" />
          <span className="text-sm">{isLoading ? 'Carregando…' : jogadores.length ? 'Adicionar jogador' : 'Adicione o primeiro jogador'}</span>
        </button>
      </div>
    </ComNarracao>
  )
}
