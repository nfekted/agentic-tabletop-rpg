import type { ReactNode } from 'react'
import { AcaoMestre } from './AcaoMestre'
import { FilaRequests } from './FilaRequests'
import { Historico } from './Historico'
import { Pendencias } from './Pendencias'

// Em tela larga a narração e o diário ficam numa coluna presa ao lado; em telas menores, embaixo.
export function ComNarracao({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-6 xl:grid xl:grid-cols-[minmax(0,1fr)_26rem] xl:items-start xl:gap-6 xl:space-y-0">
      <div className="min-w-0 space-y-5">{children}</div>
      <aside className="grid content-start gap-4 lg:grid-cols-2 xl:sticky xl:top-19 xl:flex xl:h-[calc(100vh-6rem)] xl:flex-col xl:overflow-y-auto">
        {/* a narração fica no topo e não muda de lugar quando a fila ou uma chamada aparecem */}
        <AcaoMestre />
        <div className="space-y-4 empty:hidden lg:order-first lg:col-span-full xl:order-none xl:shrink-0">
          <FilaRequests />
          <Pendencias />
        </div>
        <Historico />
      </aside>
    </div>
  )
}
