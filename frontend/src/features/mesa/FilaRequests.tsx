import { useEffect, useState } from 'react'
import { AlertTriangle, Check, Hourglass, Loader2, Play, X } from 'lucide-react'
import { Avatar } from '@/components/Avatar'
import { D20 } from '@/components/D20'
import { Button } from '@/components/ui/button'
import { filaOcupada, useAcao, useConfig, useFila, useJogadores } from '@/hooks/queries'
import { api } from '@/lib/api'
import type { Fila, FilaItem } from '@/lib/types'
import { cn } from '@/lib/utils'

const ETAPAS = { rodada: 'a rodada', cena: 'a cena', mesa: 'a mesa' } as const
const fmtTempo = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}min ${s % 60}s` : `${s}s`)

function legenda(it: FilaItem) {
  switch (it.status) {
    case 'ok': return 'respondeu'
    case 'verificando': return 'relembrando…'
    case 'aguardando': return 'esperando o limite'
    case 'interpretando': return it.etapa ? `pensando sobre ${ETAPAS[it.etapa]}` : 'pensando…'
    case 'erro': return 'travou'
    default: return 'na espera'
  }
}

// Os retratos na ordem em que vão responder.
function Vez({ fila }: { fila: Fila }) {
  const { data: jogadores = [] } = useJogadores()
  return (
    <ol className="flex gap-3 overflow-x-auto px-1 pt-1 pb-1">
      {fila.itens.map((it, i) => {
        const ativo = it.status === 'verificando' || it.status === 'interpretando' || it.status === 'aguardando'
        return (
          <li key={`${it.agente}-${i}`} className="flex w-18 shrink-0 flex-col items-center gap-1 text-center"
            title={it.tokens_previstos ? `~${it.tokens_previstos.toLocaleString('pt-BR')} tokens previstos` : undefined}>
            <div className={cn(
              'relative size-13 rounded-full ring-2 transition-all',
              ativo ? 'scale-105 ring-primary' : it.status === 'ok' ? 'ring-emerald-500' : it.status === 'erro' ? 'ring-destructive' : 'opacity-45 grayscale ring-border',
            )}>
              <Avatar nome={it.agente} v={jogadores.find((j) => j.nome === it.agente)?.avatar_v ?? null} className="size-full rounded-full ring-0" />
              {ativo && (
                <span className="absolute -right-2 -bottom-1 rounded-full bg-card p-0.5 text-primary">
                  {it.status === 'aguardando' ? <Hourglass className="size-4" /> : <D20 className="size-5" />}
                </span>
              )}
              {it.status === 'ok' && (
                <span className="absolute -right-1 -bottom-0.5 flex size-4 items-center justify-center rounded-full bg-emerald-500 text-white">
                  <Check className="size-3" />
                </span>
              )}
            </div>
            <span className="w-full truncate font-heading text-sm font-bold">{it.agente}</span>
            <span className="text-[11px] leading-tight text-muted-foreground">{legenda(it)}</span>
          </li>
        )
      })}
    </ol>
  )
}

export function FilaRequests() {
  const { data: fila, dataUpdatedAt } = useFila()
  const { data: config } = useConfig()
  const [agora, setAgora] = useState(() => Date.now())
  const continuar = useAcao(() => api.post('/fila/continuar'), [['fila']])
  const cancelar = useAcao(() => api.post('/fila/cancelar'), [['fila']])

  const esperando = fila?.status === 'aguardando_limite'
  useEffect(() => {
    if (!esperando) return
    const t = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [esperando])

  if (!fila || !filaOcupada(fila)) return null

  const pausada = fila.status === 'pausada'
  const atual = fila.itens[Math.min(fila.indice, fila.itens.length - 1)]
  const decorrido = Math.max(0, Math.floor((agora - dataUpdatedAt) / 1000))
  const restante = fila.espera_ate ? Math.max(0, Math.ceil(fila.espera_ate - fila.agora) - decorrido) : 0
  const ocupado = continuar.isPending || cancelar.isPending

  return (
    <section className={cn('space-y-3 rounded-2xl border bg-card p-4', pausada && 'border-destructive/60')}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-bold">{pausada ? 'A mesa travou' : 'Vez de responder'}</h2>
        <span className="text-xs text-muted-foreground">
          {fila.itens.filter((i) => i.status === 'ok').length} de {fila.itens.length}
        </span>
        {!pausada && (
          <Button className="ml-auto" size="xs" variant="ghost" disabled={ocupado} onClick={() => cancelar.mutate()}>
            <X /> Cancelar
          </Button>
        )}
      </div>

      {(fila.limites_ativos || config?.fila_sempre_visivel) && <Vez fila={fila} />}

      {esperando && (
        <p className="text-sm text-amber-500">
          {fila.aviso ?? 'Aguardando o limite liberar.'} {restante > 0 && <b>Retoma em {fmtTempo(restante)}.</b>}
        </p>
      )}

      {pausada && (
        <div className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3">
          <p className="flex items-start gap-2 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>
              Parou na vez de <b>{atual?.agente}</b>: {fila.erro}
            </span>
          </p>
          <div className="flex gap-2">
            <Button size="sm" disabled={ocupado} onClick={() => continuar.mutate()}>
              {continuar.isPending ? <Loader2 className="animate-spin" /> : <Play />} Continuar de {atual?.agente}
            </Button>
            <Button size="sm" variant="outline" disabled={ocupado} onClick={() => cancelar.mutate()}>
              <X /> Cancelar
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
