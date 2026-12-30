import { useRef } from 'react'
import { Backpack, BookOpen, Camera, Eye, HeartPulse, Pencil, Skull, Trash2 } from 'lucide-react'
import { Avatar } from '@/components/Avatar'
import { Balao } from '@/components/Balao'
import { ContextoBarra } from '@/components/ContextoBarra'
import { D20 } from '@/components/D20'
import { StatusBars } from '@/components/StatusBars'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { usePensando } from '@/hooks/eventos'
import { useAcao } from '@/hooks/queries'
import { gsap, useAoMudar, useTremor } from '@/lib/animacao'
import { api } from '@/lib/api'
import type { Fala, Jogador } from '@/lib/types'
import { useUi } from '@/lib/ui-context'
import { cn } from '@/lib/utils'

function Acao({ icone: Icone, rotulo, texto, onClick, perigo }: {
  icone: typeof Pencil; rotulo: string; texto?: string; onClick: () => void; perigo?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size={texto ? 'xs' : 'icon-sm'}
            onClick={onClick}
            aria-label={rotulo}
            className={cn(texto && 'px-1', perigo && 'hover:text-destructive')}
          />
        }
      >
        <Icone />
        {texto}
      </TooltipTrigger>
      <TooltipContent>{rotulo}</TooltipContent>
    </Tooltip>
  )
}

export function JogadorCard({ jogador: j, fala }: { jogador: Jogador; fala?: Fala }) {
  const { abrir } = useUi()
  const pensando = usePensando().has(j.nome)
  const mods = j.modificadores.split(',').map((m) => m.trim()).filter(Boolean)
  const alternarMorto = useAcao(
    () => api.put(`/jogadores/${j.nome}/morto`, { morto: !j.morto }),
    [['jogadores'], ['sessao'], ['turno']],
    j.morto ? `${j.nome} voltou à mesa.` : `${j.nome} foi marcado como morto.`,
  )

  const folha = useTremor<HTMLElement>(j.status)
  const carimbo = useRef<HTMLParagraphElement>(null)
  useAoMudar(j.morto, () => {
    if (j.morto) gsap.from(carimbo.current, { scale: 4, opacity: 0, duration: 0.35, ease: 'power4.in', clearProps: 'all' })
  })

  // balão e folha ocupam duas linhas da grade (subgrid): as folhas de uma fileira começam na mesma altura
  return (
    <div data-carta className="group row-span-2 grid grid-rows-subgrid gap-y-3">
      <div className="flex flex-col justify-end">
        <Balao fala={fala} nome={j.nome} />
      </div>
      <article
        ref={folha}
        className={cn(
          'papel relative flex flex-col gap-2 rounded-sm px-3 pt-4 pb-1.5 sm:group-odd:-rotate-[0.5deg] sm:group-even:rotate-[0.5deg]',
          j.morto && 'opacity-70 grayscale',
        )}
      >
        <span className="fita" aria-hidden />
        <div className="flex items-center gap-3">
          <button
            onClick={() => abrir({ tipo: 'avatar', nome: j.nome })}
            aria-label="Foto"
            title="Trocar foto"
            className="relative shrink-0 -rotate-3 bg-(--foto,#f6f2e8) p-1 pb-3 shadow-md transition-transform motion-safe:hover:rotate-0"
          >
            <Avatar nome={j.nome} v={j.avatar_v} className="size-12 rounded-none ring-0" />
            <Camera className="absolute right-1 bottom-0 size-3 text-[#55504a]" />
          </button>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-hand text-3xl leading-none font-bold">{j.nome}</h3>
            {j.morto ? (
              <p ref={carimbo} className="carimbo mt-1"><Skull className="mr-1 inline size-3" />Morto</p>
            ) : pensando ? (
              <p className="flex items-center gap-1 text-sm">
                <D20 /> pensando…
              </p>
            ) : (
              !mods.length && <p className="text-sm text-muted-foreground">sem modificadores</p>
            )}
            {mods.length > 0 && <p className="text-sm leading-snug text-muted-foreground">{mods.join(' · ')}</p>}
          </div>
        </div>
        {j.equipados.length > 0 && (
          <p className="text-sm leading-snug">
            <span className="font-bold text-muted-foreground">Equipado: </span>
            <span className="font-hand text-xl">{j.equipados.join(', ')}</span>
          </p>
        )}
        {j.situacao && (
          <div className="flex flex-wrap gap-1.5">
            {j.situacao.split(', ').map((s) => <span key={s} className="carimbo">{s}</span>)}
          </div>
        )}
        <StatusBars linha status={j.status} urlAjuste={`/fichas/${j.nome}/status/ajustar`} />
        {/* o contexto só ocupa espaço quando está perto do limite; antes disso, fica na dica do botão Memória */}
        {!j.morto && j.contexto && j.contexto.faixa !== 'verde' && <ContextoBarra ctx={j.contexto} />}
        <div className="-mx-2 mt-auto flex flex-wrap items-center border-t border-dashed pt-1">
          <Acao icone={Eye} texto="Ficha" rotulo="Ver ficha" onClick={() => abrir({ tipo: 'ficha-ver', nome: j.nome })} />
          <Acao icone={Pencil} texto="Editar" rotulo="Editar ficha" onClick={() => abrir({ tipo: 'ficha-editar', nome: j.nome })} />
          <Acao icone={Backpack} texto="Mochila" rotulo="Ver mochila" onClick={() => abrir({ tipo: 'ficha-editar', nome: j.nome, aba: 'itens' })} />
          <Acao icone={BookOpen} texto="Memória" rotulo={j.contexto ? `Memória · contexto ${j.contexto.pct.toFixed(0)}%` : 'Memória'} onClick={() => abrir({ tipo: 'memoria', nome: j.nome })} />
          <div className="ml-auto flex">
            <Acao
              icone={j.morto ? HeartPulse : Skull}
              rotulo={j.morto ? 'Reviver (volta a receber mensagens)' : 'Marcar como morto'}
              perigo={!j.morto}
              onClick={() => alternarMorto.mutate()}
            />
            {j.morto && <Acao icone={Trash2} rotulo="Excluir jogador" perigo onClick={() => abrir({ tipo: 'excluir-jogador', nome: j.nome })} />}
          </div>
        </div>
      </article>
    </div>
  )
}
