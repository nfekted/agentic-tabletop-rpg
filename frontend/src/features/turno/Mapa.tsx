import { useEffect, useRef, useState } from 'react'
import {
  DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragMoveEvent, type DragStartEvent,
} from '@dnd-kit/core'
import { BrickWall, ImagePlus, Map as MapaIcone, PencilRuler, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { gsap, useAoMudar } from '@/lib/animacao'
import { imagemMapaUrl } from '@/lib/api'
import type { AjusteImagem, GradeMapa, Pos, Tamanho, TurnoArea, TurnoMapa, TurnoObstaculo } from '@/lib/types'
import { cn, semParedesPeloNome, temParedes } from '@/lib/utils'
import { Mapa25D } from './Mapa25D'
import { CardParticipante, Icone, type Part } from './Participante'

const CELULA = 48 // px
// [borda e texto, preenchimento] — com imagem de fundo a área fica só com a borda
const CORES_AREA = [
  ['border-sky-400/70 text-sky-300', 'bg-sky-400/10'],
  ['border-emerald-400/70 text-emerald-300', 'bg-emerald-400/10'],
  ['border-amber-400/70 text-amber-300', 'bg-amber-400/10'],
  ['border-rose-400/70 text-rose-300', 'bg-rose-400/10'],
  ['border-violet-400/70 text-violet-300', 'bg-violet-400/10'],
  ['border-teal-400/70 text-teal-300', 'bg-teal-400/10'],
]
const AJUSTES: [AjusteImagem, string][] = [['esticar', 'Esticar'], ['cobrir', 'Cobrir'], ['conter', 'Conter']]
const GRADES: [GradeMapa, string][] = [['normal', '100%'], ['suave', 'Transparente'], ['oculta', 'Invisível']]
const TAMANHO_IMAGEM: Record<AjusteImagem, string> = { esticar: '100% 100%', cobrir: 'cover', conter: 'contain' }
const COR_LINHAS: Record<GradeMapa, string> = { normal: 'text-foreground/60', suave: 'text-foreground/20', oculta: '' }

type Ret = { x: number; y: number; largura: number; altura: number }
type Ferramenta = 'area' | 'obstaculo'

type Acoes = {
  ordemAtual: number | null
  emAndamento: boolean
  onFicha: (p: Part) => void
  onRemoverToken: (p: Part) => void
}

const retangulo = (a: Pos, b: Pos): Ret => ({
  x: Math.min(a.x, b.x), y: Math.min(a.y, b.y),
  largura: Math.abs(a.x - b.x) + 1, altura: Math.abs(a.y - b.y) + 1,
})
const sobrepoe = <T extends Ret>(r: Ret, lista: T[]) =>
  lista.find((a) => r.x < a.x + a.largura && a.x < r.x + r.largura && r.y < a.y + a.altura && a.y < r.y + r.altura)
const retDe = (p: Part): Ret | null => (p.pos ? { ...p.pos, ...p.tamanho } : null)
const grande = (p: Part) => p.tamanho.largura > 1 || p.tamanho.altura > 1
const pxRet = (r: Ret): React.CSSProperties =>
  ({ left: r.x * CELULA, top: r.y * CELULA, width: r.largura * CELULA, height: r.altura * CELULA })

// Camadas do fundo: as linhas da grade (por cima) e a imagem; sem imagem, só as linhas, como sempre.
function fundoDe(mapa: TurnoMapa): { className: string; style: React.CSSProperties } {
  const imagem = mapa.imagem_v ? imagemMapaUrl(mapa.imagem_v) : null
  const linha = (dir: string) => [`linear-gradient(to ${dir}, currentColor 1px, transparent 1px)`, `${CELULA}px ${CELULA}px`, 'repeat', '0 0']
  const camadas = [
    ...(!imagem || mapa.grade !== 'oculta' ? [linha('right'), linha('bottom')] : []),
    ...(imagem ? [[`url("${imagem}")`, TAMANHO_IMAGEM[mapa.ajuste], 'no-repeat', 'center']] : []),
  ]
  const camada = (i: number) => camadas.map((c) => c[i]).join(', ') || undefined
  return {
    className: imagem ? COR_LINHAS[mapa.grade] : 'text-muted-foreground/15',
    style: {
      backgroundImage: camada(0),
      backgroundSize: camada(1),
      backgroundRepeat: camada(2),
      backgroundPosition: camada(3),
      boxShadow: imagem && mapa.grade === 'oculta' ? undefined : 'inset -1px -1px 0 currentColor',
    },
  }
}

function CriarMapa({ onCriar }: { onCriar: (largura: number, altura: number) => void }) {
  const [largura, setLargura] = useState('20')
  const [altura, setAltura] = useState('12')
  const l = Number(largura), a = Number(altura)
  const valido = Number.isInteger(l) && Number.isInteger(a) && l >= 1 && l <= 100 && a >= 1 && a <= 100
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed p-8 text-center">
      <MapaIcone className="size-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">Ainda não há mapa. Escolha o tamanho em células (1 a 100); dá para mudar depois enquanto o mapa estiver vazio.</p>
      <div className="flex items-center gap-1.5">
        <Input type="number" min={1} max={100} value={largura} onChange={(e) => setLargura(e.target.value)} className="w-20" aria-label="Largura" />
        <span className="text-muted-foreground">×</span>
        <Input type="number" min={1} max={100} value={altura} onChange={(e) => setAltura(e.target.value)} className="w-20" aria-label="Altura" />
        <Button disabled={!valido} onClick={() => onCriar(l, a)}>Criar mapa</Button>
      </div>
    </div>
  )
}

function Arrastavel({ p, desativado, className, style, onClick, children }: {
  p: Part; desativado?: boolean; className?: string; style?: React.CSSProperties; onClick: () => void; children: React.ReactNode
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: p.id, disabled: desativado })
  return (
    <button ref={setNodeRef} {...attributes} {...listeners} onClick={onClick} title={p.nome} style={style}
      className={cn('touch-none', !desativado && 'cursor-grab active:cursor-grabbing', className, isDragging && 'opacity-30')}>
      {children}
    </button>
  )
}

// Camada do modo de edição: clique e arraste para desenhar o retângulo de uma área ou obstáculo.
function DesenharRet({ mapa, motivo, onConcluir }: { mapa: TurnoMapa; motivo: (r: Ret) => string | null; onConcluir: (r: Ret) => void }) {
  const [ini, setIni] = useState<Pos | null>(null)
  const [fim, setFim] = useState<Pos | null>(null)
  const cel = (e: React.PointerEvent<HTMLDivElement>): Pos => {
    const r = e.currentTarget.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(mapa.largura - 1, Math.floor((e.clientX - r.left) / CELULA))),
      y: Math.max(0, Math.min(mapa.altura - 1, Math.floor((e.clientY - r.top) / CELULA))),
    }
  }
  const ret = ini && fim ? retangulo(ini, fim) : null
  return (
    <div className="absolute inset-0 z-30 cursor-crosshair touch-none"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const c = cel(e); setIni(c); setFim(c) }}
      onPointerMove={(e) => { if (ini) setFim(cel(e)) }}
      onPointerUp={() => { if (ret) onConcluir(ret); setIni(null); setFim(null) }}>
      {ret && <RetPrevia r={ret} invalido={!!motivo(ret)} />}
    </div>
  )
}

function RetPrevia({ r, invalido }: { r: Ret; invalido: boolean }) {
  return (
    <div className={cn('pointer-events-none absolute z-30 rounded-lg border-2 border-dashed',
      invalido ? 'border-destructive bg-destructive/20' : 'border-primary bg-primary/20')} style={pxRet(r)} />
  )
}

function Grade({ mapa, areas, obstaculos, grade, alvo, alvoLivre, editando, pendente, motivo, onDesenhar, onExcluirArea, onExcluirObstaculo, onParedesArea, children }: {
  mapa: TurnoMapa; areas: TurnoArea[]; obstaculos: TurnoObstaculo[]; grade: React.RefObject<HTMLDivElement | null>
  alvo: Ret | null; alvoLivre: boolean
  editando: boolean; pendente: Ret | null; motivo: (r: Ret) => string | null; onDesenhar: (r: Ret) => void
  onExcluirArea: (id: string) => void; onExcluirObstaculo: (id: string) => void
  onParedesArea: (id: string, paredes: boolean) => void
  children: React.ReactNode
}) {
  const { setNodeRef } = useDroppable({ id: 'mapa' })
  const imagem = mapa.imagem_v ? imagemMapaUrl(mapa.imagem_v) : null
  const fundo = fundoDe(mapa)
  return (
    <div ref={setNodeRef} className={cn('moldura mx-auto max-h-[70vh] w-fit max-w-full overflow-auto bg-card p-2', editando && 'border-primary')}>
      <div
        ref={grade}
        className={cn('relative grid overflow-hidden', fundo.className)}
        style={{
          gridTemplateColumns: `repeat(${mapa.largura}, ${CELULA}px)`,
          gridTemplateRows: `repeat(${mapa.altura}, ${CELULA}px)`,
          width: mapa.largura * CELULA,
          ...fundo.style,
        }}
      >
        {areas.map((a, i) => (
          <div key={a.id}
            className={cn('pointer-events-none flex items-start justify-between gap-1 rounded-lg border-2 p-1 text-[11px] font-semibold leading-none',
              CORES_AREA[i % CORES_AREA.length][0], !imagem && CORES_AREA[i % CORES_AREA.length][1])}
            style={{ gridColumn: `${a.x + 1} / span ${a.largura}`, gridRow: `${a.y + 1} / span ${a.altura}` }}>
            <span className={cn('truncate', imagem && 'rounded bg-card/80 px-0.5 py-px')}>{a.nome}</span>
            {editando && (
              <span className="flex gap-0.5">
                <button onClick={() => onParedesArea(a.id, !temParedes(a))} aria-pressed={temParedes(a)} aria-label={`Paredes em ${a.nome}`}
                  title={temParedes(a) ? 'Com paredes na 2.5D (clique para tirar)' : 'Sem paredes na 2.5D (clique para pôr)'}
                  className={cn('pointer-events-auto relative z-40 rounded p-0.5', temParedes(a) ? 'bg-primary text-primary-foreground' : 'bg-card/80 text-muted-foreground hover:text-foreground')}>
                  <BrickWall className="size-3.5" />
                </button>
                <button onClick={() => onExcluirArea(a.id)} aria-label={`Excluir área ${a.nome}`} title={`Excluir área ${a.nome}`}
                  className="pointer-events-auto relative z-40 rounded bg-card/80 p-0.5 text-muted-foreground hover:text-destructive">
                  <Trash2 className="size-3.5" />
                </button>
              </span>
            )}
          </div>
        ))}
        {obstaculos.map((o) => (
          <div key={o.id} title={o.nome || 'Obstáculo'}
            className="pointer-events-none flex items-start justify-between gap-1 overflow-hidden rounded-md border border-muted-foreground/50 p-0.5 text-[10px] leading-none text-muted-foreground"
            style={{
              gridColumn: `${o.x + 1} / span ${o.largura}`, gridRow: `${o.y + 1} / span ${o.altura}`,
              backgroundImage: 'repeating-linear-gradient(45deg, color-mix(in oklab, currentColor 35%, transparent) 0 2px, transparent 2px 8px)',
            }}>
            <span className="truncate rounded bg-card/80 px-0.5">{o.nome}</span>
            {editando && (
              <button onClick={() => onExcluirObstaculo(o.id)} aria-label={`Excluir obstáculo ${o.nome}`} title="Excluir obstáculo"
                className="pointer-events-auto relative z-40 shrink-0 rounded bg-card/80 p-0.5 hover:text-destructive">
                <Trash2 className="size-3" />
              </button>
            )}
          </div>
        ))}
        {alvo && (
          <div className={cn('pointer-events-none absolute z-20 rounded-md border-2 border-dashed',
            alvoLivre ? 'border-primary bg-primary/20' : 'border-destructive bg-destructive/20')}
            style={pxRet(alvo)} />
        )}
        {children}
        {pendente && <RetPrevia r={pendente} invalido={!!motivo(pendente)} />}
        {editando && !pendente && <DesenharRet mapa={mapa} motivo={motivo} onConcluir={onDesenhar} />}
      </div>
    </div>
  )
}

function ForaDoMapa({ vazio, children }: { vazio: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'fora' })
  return (
    <div ref={setNodeRef} className={cn('rounded-2xl border border-dashed bg-card/40 p-3 transition-colors', isOver && 'border-primary bg-primary/10')}>
      <h3 className="mb-2 text-sm font-semibold">Fora do mapa</h3>
      {vazio
        ? <p className="text-xs text-muted-foreground">Todos estão no mapa. Arraste alguém para cá para tirá-lo.</p>
        : <div className="flex flex-wrap gap-1.5">{children}</div>}
    </div>
  )
}

function NomearRet({ r, ferramenta, problema, onCriar, onCancelar }: {
  r: Ret; ferramenta: Ferramenta; problema: string | null; onCriar: (nome: string, paredes: boolean) => void; onCancelar: () => void
}) {
  const [nome, setNome] = useState('')
  const area = ferramenta === 'area'
  const [marcado, setMarcado] = useState<boolean | null>(null) // null: segue a sugestão do nome
  const paredes = marcado ?? !semParedesPeloNome(nome)
  const ok = (!area || !!nome.trim()) && !problema
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border bg-card p-2 text-sm">
      <span className="text-muted-foreground">{area ? 'Nova área' : 'Novo obstáculo'} {r.largura} × {r.altura}:</span>
      <Input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} className="w-56"
        placeholder={area ? 'Nome (Entrada, Salão…)' : 'Nome opcional (Armário, Mesa…)'}
        onKeyDown={(e) => { if (e.key === 'Enter' && ok) onCriar(nome.trim(), paredes); if (e.key === 'Escape') onCancelar() }} />
      {area && (
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={paredes} onChange={(e) => setMarcado(e.target.checked)} />
          Com paredes
        </label>
      )}
      <Button size="sm" disabled={!ok} onClick={() => onCriar(nome.trim(), paredes)}>Criar</Button>
      <Button size="sm" variant="outline" onClick={onCancelar}>Cancelar</Button>
      {problema && <span className="text-xs text-destructive">{problema}</span>}
    </div>
  )
}

// Tamanho no mapa (em células). Com o participante no mapa, o servidor recusa se não couber a partir da posição atual.
function TamanhoControle({ tamanho, rotulo = 'Tamanho', onAplicar }: { tamanho: Tamanho; rotulo?: string; onAplicar: (t: Tamanho) => void }) {
  const [largura, setLargura] = useState(String(tamanho.largura))
  const [altura, setAltura] = useState(String(tamanho.altura))
  const l = Number(largura), a = Number(altura)
  const valido = Number.isInteger(l) && Number.isInteger(a) && l >= 1 && l <= 100 && a >= 1 && a <= 100
  const mudou = l !== tamanho.largura || a !== tamanho.altura
  return (
    <div className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
      <span>{rotulo}</span>
      <Input type="number" min={1} max={100} value={largura} onChange={(e) => setLargura(e.target.value)} className="h-7 w-14" aria-label="Largura em células" />
      <span>×</span>
      <Input type="number" min={1} max={100} value={altura} onChange={(e) => setAltura(e.target.value)} className="h-7 w-14" aria-label="Altura em células" />
      <Button size="sm" variant="secondary" disabled={!valido || !mudou} onClick={() => onAplicar({ largura: l, altura: a })}>Aplicar</Button>
    </div>
  )
}

function Segmentado<T extends string>({ rotulo, opcoes, valor, onChange }: {
  rotulo: string; opcoes: [T, string][]; valor: T; onChange: (v: T) => void
}) {
  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <span>{rotulo}</span>
      <div className="flex rounded-lg border p-0.5">
        {opcoes.map(([v, nome]) => (
          <Button key={v} size="xs" variant={valor === v ? 'secondary' : 'ghost'} onClick={() => onChange(v)}>{nome}</Button>
        ))}
      </div>
    </div>
  )
}

// Edição do mapa: imagem de fundo (e como ela aparece) e tamanho da grade (só com o mapa vazio).
function FundoControles({ mapa, vazio, onRedimensionar, onAparencia, onEnviarImagem, onRemoverImagem }: {
  mapa: TurnoMapa; vazio: boolean
  onRedimensionar: (t: Tamanho) => void
  onAparencia: (a: { ajuste: AjusteImagem; grade: GradeMapa }) => void
  onEnviarImagem: (f: File) => void
  onRemoverImagem: () => void
}) {
  const arquivo = useRef<HTMLInputElement>(null)
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card/40 p-2">
      <div className="flex items-center gap-1.5">
        <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) onEnviarImagem(f); e.target.value = '' }} />
        <Button size="sm" variant="outline" onClick={() => arquivo.current?.click()}>
          <ImagePlus /> {mapa.imagem_v ? 'Trocar imagem' : 'Imagem de fundo'}
        </Button>
        {mapa.imagem_v && (
          <Button size="sm" variant="ghost" onClick={onRemoverImagem} className="hover:text-destructive"><X /> Remover</Button>
        )}
      </div>
      {mapa.imagem_v && (
        <>
          <Segmentado rotulo="Ajuste" opcoes={AJUSTES} valor={mapa.ajuste} onChange={(ajuste) => onAparencia({ ajuste, grade: mapa.grade })} />
          <Segmentado rotulo="Grade" opcoes={GRADES} valor={mapa.grade} onChange={(grade) => onAparencia({ ajuste: mapa.ajuste, grade })} />
        </>
      )}
      {vazio
        ? <TamanhoControle key={`${mapa.largura}x${mapa.altura}`} rotulo="Tamanho do mapa" tamanho={mapa} onAplicar={onRedimensionar} />
        : <p className="text-xs text-muted-foreground">Para mudar o tamanho, o mapa precisa estar vazio (sem áreas, obstáculos ou participantes).</p>}
    </div>
  )
}

// Mapa da cena: grade com áreas (retângulos) e participantes em células.
// Clique num participante para abrir/fechar o card (vários ao mesmo tempo); o card de quem está na vez abre sozinho.
// Arraste para mudar de célula ou tirá-lo do mapa. No modo "Editar mapa", desenhe áreas ou obstáculos na grade.
export function Mapa({
  mapa, areas, obstaculos, participantes, acoes, onCriarMapa, onExcluirMapa, onRedimensionarMapa, onAparencia,
  onEnviarImagem, onRemoverImagem, onPosicionar, onRedimensionar,
  onCriarArea, onExcluirArea, onParedesArea, onCriarObstaculo, onExcluirObstaculo,
}: {
  mapa: TurnoMapa | null
  areas: TurnoArea[]
  obstaculos: TurnoObstaculo[]
  participantes: Part[]
  acoes: Acoes
  onCriarMapa: (largura: number, altura: number) => void
  onExcluirMapa: () => void
  onRedimensionarMapa: (tamanho: Tamanho) => void
  onAparencia: (aparencia: { ajuste: AjusteImagem; grade: GradeMapa }) => void
  onEnviarImagem: (arquivo: File) => void
  onRemoverImagem: () => void
  onPosicionar: (participanteId: string, pos: Pos | null) => void
  onRedimensionar: (participanteId: string, tamanho: Tamanho) => void
  onCriarArea: (area: Ret & { nome: string; paredes: boolean }) => void
  onParedesArea: (id: string, paredes: boolean) => void
  onExcluirArea: (id: string) => void
  onCriarObstaculo: (obstaculo: Ret & { nome: string }) => void
  onExcluirObstaculo: (id: string) => void
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const grade = useRef<HTMLDivElement>(null)
  const chao = useRef<((x: number, y: number) => Pos) | null>(null) // só na vista 2.5D
  const pegaChao = useRef<Pos>({ x: 0, y: 0 }) // ponto do chão inclinado em que o arrasto começou
  // posição real do ponteiro: o delta do dnd-kit soma a rolagem da página e erra o alvo quando ela rola
  const ponteiro = useRef<Pos>({ x: 0, y: 0 })
  useEffect(() => {
    const seguir = (e: PointerEvent) => { ponteiro.current = { x: e.clientX, y: e.clientY } }
    window.addEventListener('pointermove', seguir, true)
    return () => window.removeEventListener('pointermove', seguir, true)
  }, [])
  const [abertos, setAbertos] = useState<Set<string>>(new Set())
  const [confirmando, setConfirmando] = useState(false)
  const [arrastando, setArrastando] = useState<Part | null>(null)
  const [alvo, setAlvo] = useState<Ret | null>(null)
  const pega = useRef<Pos>({ x: 0, y: 0 }) // célula do token em que o ponteiro pegou
  const [editando, setEditando] = useState(false)
  const [pendente, setPendente] = useState<Ret | null>(null)
  const [ferramenta, setFerramenta] = useState<Ferramenta>('area')
  // vista 2D ou 2.5D, lembrada no navegador; a edição é sempre em 2D
  const [vista, setVista] = useState(() => (localStorage.getItem('mapa-vista') === '2.5d' ? '2.5d' : '2d'))
  const inclinada = vista === '2.5d' && !editando

  const suaVez = (p: Part) => acoes.emAndamento && !!p.ordem && p.ordem === acoes.ordemAtual
  const vezId = participantes.find(suaVez)?.id ?? null
  // Card de quem está na vez: aberto por padrão; se fechado, só volta quando a vez mudar.
  const [fechouDaVez, setFechouDaVez] = useState(false)
  const [vezAnterior, setVezAnterior] = useState(vezId)
  if (vezAnterior !== vezId) { setVezAnterior(vezId); setFechouDaVez(false) }
  // a miniatura de quem recebe a vez dá um pulo
  useAoMudar(vezId, () => {
    const peca = grade.current?.querySelector('.da-vez > *')
    if (peca) gsap.fromTo(peca, { y: 0 }, { y: -18, duration: 0.22, ease: 'power2.out', yoyo: true, repeat: 3, clearProps: 'transform' })
  })

  const aberto = (p: Part) => abertos.has(p.id) || (p.id === vezId && !fechouDaVez)
  const alternar = (p: Part) => {
    const novo = new Set(abertos)
    if (aberto(p)) {
      novo.delete(p.id)
      if (p.id === vezId) setFechouDaVez(true)
    } else if (p.id === vezId) {
      setFechouDaVez(false)
    } else {
      novo.add(p.id)
    }
    setAbertos(novo)
  }

  const noMapa = mapa ? participantes.filter((p) => p.pos) : []
  const fora = participantes.filter((p) => !mapa || !p.pos)
  const cards = participantes.filter(aberto)
  const livre = (r: Ret, id: string) =>
    !!mapa && r.x >= 0 && r.y >= 0 && r.x + r.largura <= mapa.largura && r.y + r.altura <= mapa.altura
    && !sobrepoe(r, noMapa.filter((p) => p.id !== id).map((p) => retDe(p)!))
    && !sobrepoe(r, obstaculos)
  // Por que o retângulo desenhado não pode ser criado (null = pode).
  const motivo = (r: Ret): string | null => {
    if (ferramenta === 'area') {
      const a = sobrepoe(r, areas)
      return a ? `Sobrepõe "${a.nome}".` : null
    }
    if (sobrepoe(r, obstaculos)) return 'Sobrepõe outro obstáculo.'
    if (sobrepoe(r, noMapa.map((p) => retDe(p)!))) return 'Há participantes nessas células.'
    return null
  }

  const aoIniciar = (e: DragStartEvent) => {
    const p = participantes.find((q) => q.id === e.active.id) ?? null
    setArrastando(p)
    // Token grande: mantém sob o ponteiro a célula em que ele foi pego (ex.: o canto de baixo).
    const r = e.active.rect.current.initial
    const ini = e.activatorEvent as PointerEvent
    if (inclinada && chao.current) pegaChao.current = chao.current(ini.clientX, ini.clientY)
    pega.current = p?.pos && r
      ? {
        x: Math.max(0, Math.min(p.tamanho.largura - 1, Math.floor((ini.clientX - r.left) / CELULA))),
        y: Math.max(0, Math.min(p.tamanho.altura - 1, Math.floor((ini.clientY - r.top) / CELULA))),
      }
      : { x: 0, y: 0 }
  }

  // Retângulo que o participante ocuparia (só com o ponteiro sobre a parte visível do mapa).
  const destino = (e: DragMoveEvent | DragEndEvent): Ret | null => {
    const el = grade.current
    const p = participantes.find((q) => q.id === e.active.id)
    if (!mapa || !el || !p || e.over?.id !== 'mapa') return null
    const { x: px, y: py } = ponteiro.current
    if (inclinada && chao.current) {
      const ate = chao.current(px, py)
      // miniatura: anda o mesmo tanto que o ponteiro andou no chão; quem vem de fora: a célula sob o ponteiro
      const x = p.pos ? p.pos.x + Math.round((ate.x - pegaChao.current.x) / CELULA) : Math.floor(ate.x / CELULA)
      const y = p.pos ? p.pos.y + Math.round((ate.y - pegaChao.current.y) / CELULA) : Math.floor(ate.y / CELULA)
      return x < 0 || y < 0 || x >= mapa.largura || y >= mapa.altura ? null : { x, y, ...p.tamanho }
    }
    const r = el.getBoundingClientRect()
    const x = Math.floor((px - r.left) / CELULA)
    const y = Math.floor((py - r.top) / CELULA)
    if (x < 0 || y < 0 || x >= mapa.largura || y >= mapa.altura) return null
    return { x: x - pega.current.x, y: y - pega.current.y, ...p.tamanho }
  }

  const aoMover = (e: DragMoveEvent) => {
    const d = destino(e)
    setAlvo((a) => (a?.x === d?.x && a?.y === d?.y ? a : d))
  }

  const aoSoltar = (e: DragEndEvent) => {
    const id = String(e.active.id)
    const atual = participantes.find((p) => p.id === id)?.pos ?? null
    const d = destino(e)
    setArrastando(null)
    setAlvo(null)
    if (e.over?.id === 'fora') {
      if (atual) onPosicionar(id, null)
    } else if (d && livre(d, id) && (atual?.x !== d.x || atual?.y !== d.y)) {
      onPosicionar(id, { x: d.x, y: d.y })
    }
  }

  const sairDaEdicao = () => { setEditando(false); setPendente(null) }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">Mapa da cena{mapa && <span className="ml-2 text-xs font-normal text-muted-foreground">{mapa.largura} × {mapa.altura}</span>}</h2>
        {mapa && (
          <div className="flex flex-wrap items-center gap-1.5">
            {!editando && (
              <Segmentado rotulo="Vista" opcoes={[['2d', '2D'], ['2.5d', '2.5D']]} valor={vista}
                onChange={(v) => { setVista(v); localStorage.setItem('mapa-vista', v) }} />
            )}
            <Button variant={editando ? 'default' : 'outline'} size="sm" onClick={() => (editando ? sairDaEdicao() : setEditando(true))}>
              <PencilRuler /> {editando ? 'Concluir edição' : 'Editar mapa'}
            </Button>
            {confirmando ? (
              <>
                <Button variant="destructive" size="sm" onClick={() => { setConfirmando(false); sairDaEdicao(); onExcluirMapa() }}>Excluir mapa, imagem, áreas e posições</Button>
                <Button variant="outline" size="sm" onClick={() => setConfirmando(false)}>Cancelar</Button>
              </>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setConfirmando(true)} className="hover:text-destructive"><Trash2 /> Excluir mapa</Button>
            )}
          </div>
        )}
      </div>

      {editando && mapa && (
        <FundoControles mapa={mapa} vazio={!areas.length && !obstaculos.length && !noMapa.length}
          onRedimensionar={onRedimensionarMapa} onAparencia={onAparencia}
          onEnviarImagem={onEnviarImagem} onRemoverImagem={onRemoverImagem} />
      )}
      {editando && (pendente ? (
        <NomearRet r={pendente} ferramenta={ferramenta} problema={motivo(pendente)} onCancelar={() => setPendente(null)}
          onCriar={(nome, paredes) => {
            if (ferramenta === 'area') onCriarArea({ nome, paredes, ...pendente })
            else onCriarObstaculo({ nome, ...pendente })
            setPendente(null)
          }} />
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border p-0.5">
            {(['area', 'obstaculo'] as const).map((f) => (
              <Button key={f} size="sm" variant={ferramenta === f ? 'secondary' : 'ghost'} onClick={() => setFerramenta(f)}>
                {f === 'area' ? 'Área' : 'Obstáculo'}
              </Button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {ferramenta === 'area'
              ? 'Clique e arraste na grade para desenhar uma área.'
              : 'Clique e arraste para marcar células bloqueadas (armário, mesa…). Podem ficar dentro de áreas.'}
            {' '}Use a lixeira para excluir.
          </p>
        </div>
      ))}

      <DndContext sensors={sensors} collisionDetection={pointerWithin}
        onDragStart={aoIniciar}
        onDragMove={aoMover} onDragEnd={aoSoltar}
        onDragCancel={() => { setArrastando(null); setAlvo(null) }}>
        {mapa && inclinada ? (
          <>
            <Mapa25D mapa={mapa} obstaculos={obstaculos} pecas={noMapa} celula={CELULA} fundo={fundoDe(mapa)} raiz={grade} chao={chao}
              previa={alvo && arrastando ? { peca: arrastando, x: alvo.x, y: alvo.y, livre: livre(alvo, arrastando.id) } : null}
              areas={areas.map((a, i) => ({ ...a, classe: cn(CORES_AREA[i % CORES_AREA.length][0], !mapa.imagem_v && CORES_AREA[i % CORES_AREA.length][1]) }))}
              vezId={vezId} aberto={aberto} onClicar={alternar} />
            <p className="text-xs text-muted-foreground">Arraste as miniaturas para mover e clique para abrir o card. Para editar o mapa, use “Editar mapa”.</p>
          </>
        ) : mapa ? (
          <Grade mapa={mapa} areas={areas} obstaculos={obstaculos} grade={grade}
            alvo={alvo} alvoLivre={!!alvo && !!arrastando && livre(alvo, arrastando.id)}
            editando={editando} pendente={pendente} motivo={motivo} onDesenhar={setPendente}
            onExcluirArea={onExcluirArea} onExcluirObstaculo={onExcluirObstaculo} onParedesArea={onParedesArea}>
            {noMapa.map((p) => (
              <Arrastavel key={p.id} p={p} desativado={editando} onClick={() => alternar(p)}
                className={cn('miniatura z-10 flex items-center justify-center', grande(p) && 'p-1', suaVez(p) && 'da-vez')}
                style={{ gridColumn: `${p.pos!.x + 1} / span ${p.tamanho.largura}`, gridRow: `${p.pos!.y + 1} / span ${p.tamanho.altura}` }}>
                <Icone p={p} className={cn(
                  grande(p) ? 'size-full rounded-2xl text-3xl' : 'size-10 rounded-full',
                  'transition-shadow',
                  suaVez(p) && 'ring-2 ring-primary',
                  aberto(p) && 'ring-2 ring-foreground',
                )} />
              </Arrastavel>
            ))}
          </Grade>
        ) : (
          <CriarMapa onCriar={onCriarMapa} />
        )}

        <ForaDoMapa vazio={fora.length === 0}>
          {fora.map((p) => (
            <Arrastavel key={p.id} p={p} desativado={editando} onClick={() => alternar(p)}
              className={cn('flex items-center gap-1.5 rounded-full border bg-card py-0.5 pr-2.5 pl-0.5 text-xs hover:border-primary',
                suaVez(p) && 'border-primary', aberto(p) && 'ring-2 ring-foreground')}>
              <Icone p={p} className="size-6 rounded-full text-sm" />{p.nome}
            </Arrastavel>
          ))}
        </ForaDoMapa>

        <DragOverlay>
          {/* na 2.5D, sobre o mapa, quem mostra o destino é a própria miniatura */}
          {arrastando && !(inclinada && alvo) && (grande(arrastando) ? (
            <div className="p-1" style={{ width: arrastando.tamanho.largura * CELULA, height: arrastando.tamanho.altura * CELULA }}>
              <Icone p={arrastando} className="size-full rounded-2xl text-3xl shadow-xl ring-2 ring-primary" />
            </div>
          ) : (
            <Icone p={arrastando} className="size-10 rounded-full shadow-xl ring-2 ring-primary" />
          ))}
        </DragOverlay>
      </DndContext>

      {cards.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {cards.map((p) => (
            <div key={p.id} className="space-y-1.5">
              <CardParticipante
                p={p}
                suaVez={suaVez(p)}
                onFicha={p.tipo === 'token' ? () => acoes.onFicha(p) : undefined}
                onRemover={p.tipo === 'token' ? () => acoes.onRemoverToken(p) : undefined}
              />
              <TamanhoControle key={`${p.tamanho.largura}x${p.tamanho.altura}`} tamanho={p.tamanho}
                onAplicar={(t) => onRedimensionar(p.id, t)} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
