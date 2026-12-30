import { Minus, Plus } from 'lucide-react'
import { useAcao } from '@/hooks/queries'
import { api } from '@/lib/api'
import type { Status } from '@/lib/types'
import { cn } from '@/lib/utils'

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
          <div key={s.nome} title={`${s.nome}: ${s.valor_atual}/${s.valor_max}`} className={cn(linha && 'flex items-center gap-1.5')}>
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
