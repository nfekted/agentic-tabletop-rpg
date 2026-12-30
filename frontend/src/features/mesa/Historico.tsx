import { useEffect, useRef } from 'react'
import { Lock, Undo2 } from 'lucide-react'
import { TaggedText } from '@/components/TaggedText'
import { Button } from '@/components/ui/button'
import { filaOcupada, useAcaoMestre, useFila, useSessao } from '@/hooks/queries'
import { api } from '@/lib/api'
import type { AcaoResposta } from '@/lib/types'
import { useUi } from '@/lib/ui-context'
import { cn } from '@/lib/utils'

// linha privada: "@[A|B] Autor: texto" (só A e B a leem no prompt)
const PRIVADA = /^@\[([^\]]*)\] /

export function Historico() {
  const { data: s } = useSessao()
  const { data: fila } = useFila()
  const { setTextoMestre } = useUi()
  const fim = useRef<HTMLDivElement>(null)
  const desfazer = useAcaoMestre(() => api.post<AcaoResposta>('/mestre/desfazer'))
  const linhas = s?.historico ?? []

  // só a última linha: desfazer várias é desfazer uma a uma
  const podeDesfazer = !!s?.pode_desfazer && !filaOcupada(fila) && !desfazer.isPending
  const reverter = () => desfazer.mutate(undefined, { onSuccess: (r) => { if (r.texto) setTextoMestre(r.texto) } })

  // rola só o diário: scrollIntoView rolava a página inteira junto
  useEffect(() => {
    const caixa = fim.current?.parentElement
    caixa?.scrollTo({ top: caixa.scrollHeight, behavior: 'smooth' })
  }, [linhas.length])

  return (
    <section className="papel flex h-full max-h-[32rem] min-h-64 flex-col xl:h-auto xl:max-h-none xl:flex-1 rounded-sm border-l-[0.8rem] border-l-(--carimbo)">
      <h2 className="border-b px-5 py-3 text-xl font-bold">Diário da sessão</h2>
      <div className="pautado flex-1 overflow-y-auto px-5">
        {linhas.length === 0 && <p className="font-hand text-2xl leading-7 text-muted-foreground">A página ainda está em branco.</p>}
        {linhas.map((bruta, i) => {
          const m = PRIVADA.exec(bruta)
          const ouvintes = m ? m[1].split('|') : null
          const linha = m ? bruta.slice(m[0].length) : bruta
          const k = linha.indexOf(':')
          const autor = k >= 0 ? linha.slice(0, k).trim() : 'Mestre'
          const resto = k >= 0 ? linha.slice(k + 1).trim() : linha
          const mestre = autor.startsWith('Mestre')
          return (
            <div key={i} className="pb-7">
                <p className={cn('flex items-center gap-1 font-heading text-base leading-7 font-bold', mestre && 'text-(--carimbo)')}>
                  {autor}
                  {ouvintes && (
                    <span className="flex items-center gap-0.5 font-sans text-sm font-normal text-(--cor-privado)" title="Só estes jogadores leem esta linha no prompt">
                      <Lock className="size-3" /> {ouvintes.join(', ')}
                    </span>
                  )}
                </p>
                <TaggedText texto={resto} plano={mestre} className="block font-hand text-[1.4rem] leading-7" />
                {podeDesfazer && i === linhas.length - 1 && (
                  <Button variant="ghost" size="xs" className="h-7 text-muted-foreground" onClick={reverter}
                    title={mestre ? 'Apaga esta fala do histórico e devolve o texto ao campo de envio.' : 'Apaga esta resposta do histórico e da memória da rodada.'}>
                    <Undo2 /> Desfazer
                  </Button>
                )}
            </div>
          )
        })}
        <div ref={fim} />
      </div>
    </section>
  )
}
