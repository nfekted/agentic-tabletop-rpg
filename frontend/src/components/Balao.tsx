import { useRef, useState } from 'react'
import { Info, MessageSquare, X } from 'lucide-react'
import { DetalhesDialog } from '@/components/DetalhesDialog'
import { TaggedText } from '@/components/TaggedText'
import { gsap, useAoMudar } from '@/lib/animacao'
import type { Fala } from '@/lib/types'
import { cn } from '@/lib/utils'

// Balão da última fala: cheio = aprovada, tracejado = aguardando aprovação, pontilhado roxo = pensamento privado.
export function Balao({ fala, nome, compacto }: { fala?: Fala; nome?: string; compacto?: boolean }) {
  const [fechada, setFechada] = useState<number | null>(null)
  const [info, setInfo] = useState(false)
  const balao = useRef<HTMLDivElement>(null)
  useAoMudar(fala?.seq, () => {
    if (balao.current) gsap.from(balao.current, { scale: 0.5, y: 14, opacity: 0, transformOrigin: '0% 100%', duration: 0.4, ease: 'back.out(2)', clearProps: 'all' })
  })
  if (!fala) return null

  if (fechada === fala.seq)
    return (
      <button
        onClick={() => setFechada(null)}
        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <MessageSquare className="size-3" /> Restaurar última fala
      </button>
    )

  const estilo = fala.privado
    ? 'rounded-3xl border-2 border-dotted border-(--cor-privado) bg-card italic'
    : fala.aprovada
      ? 'border-border bg-card'
      : 'border-2 border-dashed border-primary/70 bg-card'

  return (
    <div ref={balao}>
      <div
        className={cn(
          'relative max-h-48 overflow-y-auto rounded-2xl rounded-bl-sm border px-3 py-2 pr-11 text-sm leading-snug shadow-md',
          compacto && 'max-h-32 text-xs',
          estilo,
        )}
      >
        {nome && (
          <button
            onClick={() => setInfo(true)}
            className="absolute top-1 right-5 rounded p-0.5 text-(--cor-duvida) hover:brightness-125"
            aria-label="Detalhar habilidades e itens citados"
            title="Detalhar habilidades e itens citados"
          >
            <Info className="size-3" />
          </button>
        )}
        <button
          onClick={() => setFechada(fala.seq)}
          className="absolute top-1 right-1 rounded p-0.5 text-muted-foreground hover:text-foreground"
          aria-label="Fechar fala"
        >
          <X className="size-3" />
        </button>
        <TaggedText texto={fala.texto} />
      </div>
      {info && nome && <DetalhesDialog nome={nome} texto={fala.texto} onFechar={() => setInfo(false)} />}
      {fala.privado && <p className="mt-0.5 text-[11px] text-(--cor-privado)">pensamento privado — só o mestre vê</p>}
      {!fala.privado && !fala.aprovada && (
        <p className="mt-0.5 text-[11px] text-primary">aguardando aprovação do mestre</p>
      )}
    </div>
  )
}
