import { Popover } from '@base-ui/react/popover'
import { Input } from '@/components/ui/input'
import type { ParNomeValor } from '@/lib/types'
import { cn, patchAt } from '@/lib/utils'

// posição (em %) de um ponto numa circunferência; 0 graus é o topo
const ponto = (graus: number, raio: number) => ({
  x: 50 + raio * Math.sin((graus * Math.PI) / 180),
  y: 50 - raio * Math.cos((graus * Math.PI) / 180),
})

// lugar de cada opção na roda: mais em cima e à direita, menos à esquerda e embaixo
const OPCOES = [
  { delta: 2, graus: 0 },
  { delta: 1, graus: 90 },
  { delta: -1, graus: 270 },
  { delta: -2, graus: 180 },
]

// Círculo do atributo: clicar abre a roda de valores. Texto que não é número (ex.: "d8") continua digitável.
function Atributo({ nome, valor, onChange }: { nome: string; valor: string; onChange: (v: string) => void }) {
  const n = Number(valor)
  if (!Number.isInteger(n)) {
    return <Input value={valor} aria-label={`${nome}: valor`} className="circulo" onChange={(e) => onChange(e.target.value)} />
  }
  const sinal = valor.trim().startsWith('+')
  const texto = (x: number) => (sinal && x > 0 ? `+${x}` : String(x))
  const opcao = 'absolute flex -translate-1/2 items-center justify-center rounded-full border-2 font-hand'

  return (
    <Popover.Root>
      <Popover.Trigger aria-label={`${nome}: ${valor || 0}. Mudar valor`}
        className="circulo cursor-pointer bg-(--papel) transition-transform outline-none hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/50">
        {valor || 0}
      </Popover.Trigger>
      <Popover.Portal>
        {/* sideOffset negativo: a roda abre centrada em cima do círculo */}
        <Popover.Positioner className="z-60" sideOffset={({ anchor, positioner }) => -(anchor.height + positioner.height) / 2}>
          <Popover.Popup aria-label={`Valor de ${nome}`}
            className="papel relative size-52 rounded-full border-4 border-foreground outline-none motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:fade-in">
            {OPCOES.map(({ delta, graus }) => {
              const { x, y } = ponto(graus, 34)
              return (
                <Popover.Close key={delta} onClick={() => onChange(texto(n + delta))} style={{ left: `${x}%`, top: `${y}%` }}
                  className={cn(opcao, 'size-13 cursor-pointer text-2xl outline-none hover:bg-primary hover:text-primary-foreground focus-visible:bg-primary focus-visible:text-primary-foreground')}>
                  {texto(n + delta)}
                </Popover.Close>
              )
            })}
            <Popover.Close aria-label={`Manter ${texto(n)}`} style={{ left: '50%', top: '50%' }}
              className={cn(opcao, 'size-16 cursor-pointer border-primary bg-primary text-3xl font-bold text-primary-foreground')}>
              {texto(n)}
            </Popover.Close>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

// Atributos nos vértices de um polígono. Fora de 3 a 8 o desenho não fecha bem: viram uma fileira.
export function RodaAtributos({ atributos, onChange }: { atributos: ParNomeValor[]; onChange: (a: ParNomeValor[]) => void }) {
  const roda = atributos.length >= 3 && atributos.length <= 8
  const pontos = atributos.map((_, i) => ponto((360 * i) / atributos.length, 38))

  return (
    <div className={roda ? 'relative mx-auto aspect-square w-full max-w-90' : 'flex flex-wrap justify-around gap-3'}>
      {roda && (
        <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full text-muted-foreground" fill="none" stroke="currentColor">
          <polygon points={pontos.map((p) => `${p.x},${p.y}`).join(' ')} strokeWidth="0.6" strokeLinejoin="round" />
          {pontos.map((p, i) => <line key={i} x1="50" y1="50" x2={p.x} y2={p.y} strokeWidth="0.35" strokeDasharray="1.5 2" />)}
        </svg>
      )}
      {atributos.map((a, i) => (
        <div key={a.nome} className={cn('flex flex-col items-center gap-0.5', roda && 'absolute -translate-1/2')}
          style={roda ? { left: `${pontos[i].x}%`, top: `${pontos[i].y}%` } : undefined}>
          <Atributo nome={a.nome} valor={a.valor} onChange={(valor) => onChange(patchAt(atributos, i, { valor }))} />
          <span className="rounded bg-(--papel) px-1 font-heading text-sm font-bold">{a.nome}</span>
        </div>
      ))}
    </div>
  )
}
