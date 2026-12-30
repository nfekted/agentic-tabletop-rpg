import { Dices, ListChecks, NotebookPen, Save, ScrollText, Settings, Skull, Swords } from 'lucide-react'
import { LimitesSidebar } from '@/components/LimitesSidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTurno } from '@/hooks/queries'
import { useUi, type View } from '@/lib/ui-context'
import { cn } from '@/lib/utils'

function Item({ icone: Icone, rotulo, curto, ativo, onClick, ponto }: {
  icone: typeof Dices; rotulo: string; curto: string; ativo?: boolean; onClick: () => void; ponto?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            onClick={onClick}
            aria-label={rotulo}
            aria-current={ativo ? 'page' : undefined}
            className={cn(
              'relative flex min-h-11 min-w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 md:w-16 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground',
              ativo && 'bg-sidebar-accent text-primary',
            )}
          />
        }
      >
        <Icone className="size-5" />
        <span className="text-[10px] leading-none font-bold">{curto}</span>
        {ponto && <span className="absolute top-2 right-2 size-2 rounded-full bg-primary" />}
      </TooltipTrigger>
      <TooltipContent side="right" className="hidden md:block">{rotulo}</TooltipContent>
    </Tooltip>
  )
}

export function Sidebar() {
  const { view, setView, abrir } = useUi()
  const { data: turno } = useTurno()
  const nav = (v: View, icone: typeof Dices, rotulo: string, curto: string, ponto?: boolean) => (
    <Item icone={icone} rotulo={rotulo} curto={curto} ativo={view === v} onClick={() => setView(v)} ponto={ponto} />
  )
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t bg-sidebar p-1.5 md:inset-y-0 md:right-auto md:w-[4.75rem] md:flex-col md:overflow-y-auto md:justify-start md:gap-1 md:border-t-0 md:border-r md:py-3"
      aria-label="Navegação"
    >
      <div className="hidden size-10 items-center justify-center text-primary md:mb-3 md:flex"><Dices className="size-7" /></div>
      {nav('mesa', Dices, 'Mesa', 'Mesa')}
      {nav('turnos', Swords, 'Modo mapa', 'Mapa', turno?.ativo)}
      {nav('tokens', Skull, 'Inimigos, NPCs e itens', 'Bestiário')}
      <Item icone={NotebookPen} rotulo="Anotações do mestre" curto="Caderno" onClick={() => abrir({ tipo: 'anotacoes' })} />
      <div className="hidden flex-1 md:block" />
      <LimitesSidebar />
      <Item icone={ScrollText} rotulo="Regras" curto="Regras" onClick={() => abrir({ tipo: 'regras' })} />
      <Item icone={ListChecks} rotulo="Padrão de status e atributos" curto="Status" onClick={() => abrir({ tipo: 'padrao-ficha' })} />
      <Item icone={Save} rotulo="Salvar / restaurar mesa" curto="Salvar" onClick={() => abrir({ tipo: 'mesas' })} />
      <Item icone={Settings} rotulo="Configurações da LLM" curto="Ajustes" onClick={() => abrir({ tipo: 'config' })} />
    </nav>
  )
}
