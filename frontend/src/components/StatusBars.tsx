import { useRef } from 'react'
import { Minus, Plus } from 'lucide-react'
import { useAcao } from '@/hooks/queries'
import { gsap, useAoMudar } from '@/lib/animacao'
import { api } from '@/lib/api'
import type { Status } from '@/lib/types'
import { cn } from '@/lib/utils'

/** "−3" ou "+2" que sobe do valor quando ele muda; mudanças seguidas se somam enquanto o número está na tela. */
function Variacao({ valor }: { valor: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const soma = useRef(0)
  const linhaDoTempo = useRef<gsap.core.Timeline>(null)
  useAoMudar(valor, (antes) => {
    const el = ref.current!
    soma.current += valor - antes
    el.textContent = soma.current > 0 ? `+${soma.current}` : `−${-soma.current}`
    el.style.color = soma.current > 0 ? 'var(--ctx-verde)' : 'var(--destructive)'
    linhaDoTempo.current?.kill()
    if (!soma.current) return void gsap.set(el, { opacity: 0 })
    linhaDoTempo.current = gsap.timeline({ onComplete: () => { soma.current = 0 } })
      .fromTo(el, { y: 0, scale: 1.6, opacity: 1 }, { scale: 1, duration: 0.25, ease: 'back.out(2)' })
      .to(el, { y: -22, duration: 1.3, ease: 'power1.out' })
      .to(el, { opacity: 0, duration: 0.4 }, '-=0.4')
  })
  return <span ref={ref} aria-hidden className="pointer-events-none absolute -top-6 right-0 z-10 font-hand text-3xl leading-none font-bold opacity-0" />
}

// Com `urlAjuste`, mostra − e + nas pontas da barra para ajustar o valor atual de 1 em 1 (entre 0 e o máximo).
// `linha` põe nome, barra e valor lado a lado (ficha da mesa).
export function StatusBars({ status, compacto, linha, urlAjuste }: { status: Status[]; compacto?: boolean; linha?: boolean; urlAjuste?: string }) {
  const ajustar = useAcao(
    (v: { nome: string; delta: number }) => api.post(`${urlAjuste}`, v),
    [['jogadores'], ['ficha'], ['turno']],
  )
  if (!status.length) return null
  const botao = 'flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent'
  return (
    <div className={compacto || linha ? 'space-y-1' : 'space-y-1.5'}>
      {status.map((s) => {
        const pct = s.valor_max > 0 ? Math.max(0, Math.min(100, (s.valor_atual / s.valor_max) * 100)) : 0
        return (
          <div key={s.nome} title={`${s.nome}: ${s.valor_atual}/${s.valor_max}`} className={cn('relative', linha && 'flex items-center gap-1.5')}>
            <Variacao valor={s.valor_atual} />
            <div className={cn('text-xs leading-none text-muted-foreground', linha ? 'contents' : 'flex items-end justify-between')}>
              <span className={cn('truncate font-bold', linha && 'w-9 shrink-0')}>{s.nome}</span>
              <span className={cn('font-hand tabular-nums text-foreground', compacto ? 'text-base' : 'text-xl', linha && 'order-last w-12 shrink-0 text-right')}>{s.valor_atual}/{s.valor_max}</span>
            </div>
            <div className={cn('flex items-center gap-1', linha ? 'min-w-0 flex-1' : 'mt-0.5')}>
              {urlAjuste && (
                <button className={botao} aria-label={`Diminuir ${s.nome}`} disabled={s.valor_atual <= 0 || ajustar.isPending}
                  onClick={() => ajustar.mutate({ nome: s.nome, delta: -1 })}><Minus className="size-3" /></button>
              )}
              <div className="barra flex-1">
                <div className="transition-all" style={{ width: `${pct}%`, '--c': s.cor } as React.CSSProperties} />
              </div>
              {urlAjuste && (
                <button className={botao} aria-label={`Aumentar ${s.nome}`} disabled={s.valor_atual >= s.valor_max || ajustar.isPending}
                  onClick={() => ajustar.mutate({ nome: s.nome, delta: 1 })}><Plus className="size-3" /></button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
