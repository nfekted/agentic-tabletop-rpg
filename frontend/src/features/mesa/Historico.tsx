import { useEffect, useRef, useState } from 'react'
import { Lock, Undo2 } from 'lucide-react'
import { TaggedText } from '@/components/TaggedText'
import { Button } from '@/components/ui/button'
import { filaOcupada, useAcaoMestre, useFila, useSessao } from '@/hooks/queries'
import { gsap, semMovimento, useGSAP } from '@/lib/animacao'
import { api } from '@/lib/api'
import type { AcaoResposta } from '@/lib/types'
import { useUi } from '@/lib/ui-context'
import { cn } from '@/lib/utils'

// linha privada: "@[A|B] Autor: texto" (só A e B a leem no prompt)
const PRIVADA = /^@\[([^\]]*)\] /

/** Autor e texto de uma linha do diário. */
function Entrada({ bruta }: { bruta: string }) {
  const m = PRIVADA.exec(bruta)
  const ouvintes = m ? m[1].split('|') : null
  const linha = m ? bruta.slice(m[0].length) : bruta
  const k = linha.indexOf(':')
  const autor = k >= 0 ? linha.slice(0, k).trim() : 'Mestre'
  const resto = k >= 0 ? linha.slice(k + 1).trim() : linha
  const mestre = autor.startsWith('Mestre')
  return (
    <>
      <p className={cn('flex items-center gap-1 font-heading text-base leading-7 font-bold', mestre && 'text-(--carimbo)')}>
        {autor}
        {ouvintes && (
          <span className="flex items-center gap-0.5 font-sans text-sm font-normal text-(--cor-privado)" title="Só estes jogadores leem esta linha no prompt">
            <Lock className="size-3" /> {ouvintes.join(', ')}
          </span>
        )}
      </p>
      <div data-texto>
        <TaggedText texto={resto} plano={mestre} className="block font-hand text-[1.4rem] leading-7" />
      </div>
    </>
  )
}

/** Revela o texto da esquerda para a direita, uma linha de cada vez, como quem escreve. */
function escrever(el: HTMLElement) {
  const altura = parseFloat(getComputedStyle(el.firstElementChild!).lineHeight)
  const total = Math.max(1, Math.round(el.offsetHeight / altura))
  const pena = { linhas: 0 }
  const recortar = () => {
    const feitas = Math.floor(pena.linhas), x = `${(pena.linhas - feitas) * 100}%`
    const topo = `${feitas * altura}px`, base = `${(feitas + 1) * altura}px`
    el.style.clipPath = `polygon(0 0, 100% 0, 100% ${topo}, ${x} ${topo}, ${x} ${base}, 0 ${base})`
  }
  recortar()
  return gsap.to(pena, {
    linhas: total, duration: Math.min(0.5 * total, 2.5), ease: 'none',
    onUpdate: recortar, onComplete: () => { el.style.clipPath = '' },
  })
}

/** Cópia da página que acabou de ser encerrada; vira e revela a folha em branco. */
function PaginaVirando({ linhas, aoTerminar }: { linhas: string[]; aoTerminar: () => void }) {
  const folha = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    gsap.timeline({ onComplete: aoTerminar })
      .to(folha.current, { rotationY: -100, transformPerspective: 1400, transformOrigin: 'left center', duration: 0.8, ease: 'power2.in' })
      .to(folha.current, { opacity: 0, duration: 0.2 }, '-=0.2')
  })
  return (
    <div ref={folha} aria-hidden className="papel pointer-events-none absolute inset-y-0 right-0 -left-[0.8rem] z-10 flex flex-col rounded-sm border-l-[0.8rem] border-l-(--carimbo)">
      <p className="border-b px-5 py-3 font-heading text-xl font-bold">Diário da sessão</p>
      <div className="pautado flex min-h-0 flex-1 flex-col justify-end overflow-hidden px-5">
        {linhas.slice(-8).map((bruta, i) => <div key={i} className="shrink-0 pb-7"><Entrada bruta={bruta} /></div>)}
      </div>
    </div>
  )
}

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

  // anima só o que muda com o diário já na tela: abrir a página ou trocar de tela não conta
  const diario = useRef<HTMLElement>(null)
  const anterior = useRef<string[] | null>(null)
  const [virando, setVirando] = useState<string[] | null>(null)
  useGSAP(() => {
    if (!s) return
    const antes = anterior.current
    anterior.current = s.historico
    if (!antes || semMovimento()) return
    if (s.historico.length > antes.length) {
      diario.current!.querySelectorAll<HTMLElement>('[data-entrada] [data-texto]').forEach((el, i) => {
        if (i >= antes.length) escrever(el)
      })
    } else if (antes.length && !s.historico.length && !s.rodada_ativa) {
      setVirando(antes) // rodada encerrada (desfazer a única linha mantém a rodada ativa)
    }
  }, { dependencies: [s?.historico.length] })

  // rola só o diário: scrollIntoView rolava a página inteira junto
  useEffect(() => {
    const caixa = fim.current?.parentElement
    caixa?.scrollTo({ top: caixa.scrollHeight, behavior: 'smooth' })
  }, [linhas.length])

  return (
    <section ref={diario} className="papel relative flex h-full max-h-[32rem] min-h-64 flex-col xl:h-auto xl:max-h-none xl:flex-1 rounded-sm border-l-[0.8rem] border-l-(--carimbo)">
      <h2 className="border-b px-5 py-3 text-xl font-bold">Diário da sessão</h2>
      <div className="pautado flex-1 overflow-y-auto px-5">
        {linhas.length === 0 && <p className="font-hand text-2xl leading-7 text-muted-foreground">A página ainda está em branco.</p>}
        {linhas.map((bruta, i) => (
          <div key={i} data-entrada className="pb-7">
            <Entrada bruta={bruta} />
            {podeDesfazer && i === linhas.length - 1 && (
              <Button variant="ghost" size="xs" className="h-7 text-muted-foreground" onClick={reverter}
                title={bruta.replace(PRIVADA, '').startsWith('Mestre') ? 'Apaga esta fala do histórico e devolve o texto ao campo de envio.' : 'Apaga esta resposta do histórico e da memória da rodada.'}>
                <Undo2 /> Desfazer
              </Button>
            )}
          </div>
        ))}
        <div ref={fim} />
      </div>
      {virando && <PaginaVirando linhas={virando} aoTerminar={() => setVirando(null)} />}
    </section>
  )
}
