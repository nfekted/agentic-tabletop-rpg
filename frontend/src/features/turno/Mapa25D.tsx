import { useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { RotateCcw, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Pos, TurnoArea, TurnoMapa, TurnoObstaculo } from '@/lib/types'
import { cn, temParedes } from '@/lib/utils'
import { Icone, type Part } from './Participante'

const INCLINACAO = 52 // graus em relação à vista de cima
const ALTO = 110 // px: o que mais se eleva do chão, para reservar espaço

// Escala e posição para o tabuleiro inclinado caber na largura: projeta os cantos como o CSS faz.
function enquadrar(larguraPx: number, alturaPx: number, giro: number, perspectiva: number, disponivel: number) {
  const g = (giro * Math.PI) / 180
  const i = (INCLINACAO * Math.PI) / 180
  const xs: number[] = [], ys: number[] = []
  for (const x of [-larguraPx / 2, larguraPx / 2]) {
    for (const y of [-alturaPx / 2, alturaPx / 2]) {
      for (const z of [-16, ALTO]) {
        const xg = x * Math.cos(g) - y * Math.sin(g)
        const yg = x * Math.sin(g) + y * Math.cos(g)
        const f = perspectiva / (perspectiva - (yg * Math.sin(i) + z * Math.cos(i)))
        xs.push(xg * f)
        ys.push((yg * Math.cos(i) - z * Math.sin(i)) * f)
      }
    }
  }
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const escala = Math.min(1.25, disponivel / (maxX - minX + 24), (window.innerHeight * 0.75) / (maxY - minY))
  return { escala, altura: (maxY - minY) * escala + 16, x: (-(minX + maxX) / 2) * escala, y: -minY * escala + 8 }
}

// Caminho inverso: ponto da tela (relativo à origem da câmera) para o ponto do chão do tabuleiro.
function noChao(sx: number, sy: number, escala: number, giro: number, perspectiva: number): Pos {
  const g = (giro * Math.PI) / 180
  const i = (INCLINACAO * Math.PI) / 180
  const u = sx / escala, v = sy / escala
  const yg = (v * perspectiva) / (perspectiva * Math.cos(i) + v * Math.sin(i))
  const xg = (u * (perspectiva - yg * Math.sin(i))) / perspectiva
  return { x: xg * Math.cos(g) + yg * Math.sin(g), y: -xg * Math.sin(g) + yg * Math.cos(g) }
}

type Ret = { x: number; y: number; w: number; h: number }

// Bloco em pé sobre o chão: quatro lados e (opcionalmente) o topo.
function Caixa({ r, altura, base = 0, lado, topo, children }: {
  r: Ret; altura: number; base?: number; lado: string; topo?: string; children?: React.ReactNode
}) {
  const faces: [React.CSSProperties, string][] = [
    [{ left: r.x, top: r.y + r.h - altura, width: r.w, height: altura, transformOrigin: 'bottom', transform: `translateZ(${base}px) rotateX(-90deg)` }, 'brightness-90'],
    [{ left: r.x, top: r.y, width: r.w, height: altura, transformOrigin: 'top', transform: `translateZ(${base}px) rotateX(90deg)` }, 'brightness-60'],
    [{ left: r.x - altura, top: r.y, width: altura, height: r.h, transformOrigin: 'right', transform: `translateZ(${base}px) rotateY(90deg)` }, 'brightness-75'],
    [{ left: r.x + r.w, top: r.y, width: altura, height: r.h, transformOrigin: 'left', transform: `translateZ(${base}px) rotateY(-90deg)` }, 'brightness-75'],
  ]
  return (
    <>
      {faces.map(([style, luz], i) => <div key={i} className={cn('pointer-events-none absolute', lado, luz)} style={style} />)}
      {topo && (
        <div className={cn('pointer-events-none absolute flex items-center justify-center overflow-hidden', topo)}
          style={{ left: r.x, top: r.y, width: r.w, height: r.h, transform: `translateZ(${base + altura}px)` }}>{children}</div>
      )}
    </>
  )
}

// Coluna: prisma de oito lados.
function Coluna({ r, altura }: { r: Ret; altura: number }) {
  const raio = Math.min(r.w, r.h) * 0.36
  const face = 2 * raio * Math.tan(Math.PI / 8) + 0.5
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2
  return (
    <>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="pointer-events-none absolute bg-linear-to-r from-stone-500 via-stone-300 to-stone-500"
          style={{
            left: cx - face / 2, top: cy - altura, width: face, height: altura, transformOrigin: 'bottom',
            transform: `rotateZ(${i * 45}deg) translateY(${raio}px) rotateX(-90deg)`,
          }} />
      ))}
      <div className="pointer-events-none absolute rounded-[30%] bg-stone-300"
        style={{ left: cx - raio * 1.2, top: cy - raio * 1.2, width: raio * 2.4, height: raio * 2.4, transform: `translateZ(${altura}px)` }} />
    </>
  )
}

const PAREDE = 'bg-[repeating-linear-gradient(0deg,#57534e_0_2px,transparent_2px_14px),repeating-linear-gradient(90deg,#57534e_0_2px,#8f877d_2px_30px)]'
const MOVEL = 'bg-[repeating-linear-gradient(90deg,#6b4527_0_10px,#7d5330_10px_20px)]'

function Obstaculo({ o, celula }: { o: TurnoObstaculo; celula: number }) {
  const r = { x: o.x * celula, y: o.y * celula, w: o.largura * celula, h: o.altura * celula }
  if (/colun|pilar/i.test(o.nome)) return <Coluna r={r} altura={celula * 2} />
  const parede = /pared|muro|muralha/i.test(o.nome)
  return (
    <Caixa r={r} altura={celula * (parede ? 1.5 : 0.6)} lado={parede ? PAREDE : MOVEL}
      topo={parede ? 'bg-stone-400' : 'bg-[#94673f]'}>
      {!parede && <span className="truncate px-1 text-[10px] font-bold text-white/90">{o.nome}</span>}
    </Caixa>
  )
}

const ESPESSURA = 8

// Cada área vira um cômodo. Do lado da câmera (ou colado em outra área) a parede é baixa, para ver dentro.
function Paredes({ areas, celula, giro }: { areas: TurnoArea[]; celula: number; giro: number }) {
  const fechadas = areas.filter(temParedes)
  const g = (giro * Math.PI) / 180
  return fechadas.flatMap((a) => {
    const x = a.x * celula, y = a.y * celula, w = a.largura * celula, h = a.altura * celula, m = ESPESSURA / 2
    const cruza = (i1: number, t1: number, i2: number, t2: number) => i1 < i2 + t2 && i2 < i1 + t1
    const vizinha = (nx: number, ny: number) => fechadas.some((b) => (nx
      ? (nx > 0 ? b.x === a.x + a.largura : b.x + b.largura === a.x) && cruza(a.y, a.altura, b.y, b.altura)
      : (ny > 0 ? b.y === a.y + a.altura : b.y + b.altura === a.y) && cruza(a.x, a.largura, b.x, b.largura)))
    const lados = [
      { nx: 0, ny: -1, r: { x: x - m, y: y - m, w: w + ESPESSURA, h: ESPESSURA } },
      { nx: 0, ny: 1, r: { x: x - m, y: y + h - m, w: w + ESPESSURA, h: ESPESSURA } },
      { nx: -1, ny: 0, r: { x: x - m, y: y + m, w: ESPESSURA, h: h - ESPESSURA } },
      { nx: 1, ny: 0, r: { x: x + w - m, y: y + m, w: ESPESSURA, h: h - ESPESSURA } },
    ]
    return lados.map(({ nx, ny, r }) => {
      const perto = nx * Math.sin(g) + ny * Math.cos(g) > 0.01
      return <Caixa key={`${a.id}${nx}${ny}`} r={r} altura={celula * (perto || vizinha(nx, ny) ? 0.16 : 1.1)} lado={PAREDE} topo="bg-stone-300" />
    })
  })
}

// Miniatura de papelão encaixada numa base de plástico, sempre de frente para a câmera.
function Miniatura({ p, celula, giro, vez, aberta, fantasma, onClick }: {
  p: Part; celula: number; giro: number; vez: boolean; aberta: boolean; fantasma?: boolean; onClick?: () => void
}) {
  // o fantasma é a prévia do destino durante o arrasto
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: fantasma ? `${p.id}:fantasma` : p.id, disabled: fantasma })
  const lado = Math.min(p.tamanho.largura, p.tamanho.altura) * celula
  const largura = lado * 1.1, altura = largura * 1.4
  const cx = (p.pos!.x + p.tamanho.largura / 2) * celula
  const cy = (p.pos!.y + p.tamanho.altura / 2) * celula
  return (
    <>
      {/* a base no chão */}
      <div className={cn('pointer-events-none absolute rounded-full border-2 shadow-[0_0_8px_2px_rgb(0_0_0/45%)]',
        vez ? 'border-(--primary) bg-(--primary)/60' : 'border-white/70 bg-white/30')}
        style={{ left: cx - lado * 0.46, top: cy - lado * 0.46, width: lado * 0.92, height: lado * 0.92, transform: 'translateZ(1px)' }} />
      <button ref={setNodeRef} {...attributes} {...listeners} onClick={onClick} title={p.nome} aria-label={p.nome}
        className={cn('absolute touch-none cursor-grab outline-none transform-3d focus-visible:brightness-125 active:cursor-grabbing',
          vez && !fantasma && 'da-vez', isDragging && 'opacity-30', fantasma && 'pointer-events-none opacity-70')}
        style={{
          left: cx - largura / 2, top: cy - altura, width: largura, height: altura, transformOrigin: '50% 100%',
          transform: `translateZ(3px) rotateZ(${-giro}deg) rotateX(-90deg)`,
        }}>
        <div className="relative size-full">
          <div className={cn('size-full overflow-hidden border-[3px] border-b-0 bg-[#cfc8b8] shadow-[3px_0_0_#8d8676]',
            aberta ? 'border-(--primary)' : 'border-[#e9e4d6]')}
            style={{ borderRadius: '50% 50% 0 0 / 22% 22% 0 0' }}>
            <Icone p={p} className="size-full rounded-none object-cover text-3xl ring-0" />
          </div>
          {/* o encaixe de plástico transparente */}
          <div className="absolute -inset-x-1.5 -bottom-0.5 h-[18%] rounded-[45%_45%_30%_30%] border border-white/80 bg-linear-to-b from-white/65 via-white/20 to-white/45" />
          <span className="absolute -top-5 left-1/2 -translate-x-1/2 rounded bg-black/70 px-1.5 text-[11px] leading-4 font-bold whitespace-nowrap text-white">{p.nome}</span>
        </div>
      </button>
    </>
  )
}

export function Mapa25D({ mapa, areas, obstaculos, pecas, celula, fundo, raiz, chao, previa, vezId, aberto, onClicar }: {
  mapa: TurnoMapa
  areas: (TurnoArea & { classe: string })[]
  obstaculos: TurnoObstaculo[]
  pecas: Part[]
  celula: number
  fundo: { className: string; style: React.CSSProperties }
  raiz: React.RefObject<HTMLDivElement | null>
  // preenchida aqui: ponto da tela -> ponto do chão em px, a partir do canto do mapa
  chao: React.RefObject<((x: number, y: number) => Pos) | null>
  previa: { peca: Part; x: number; y: number; livre: boolean } | null
  vezId: string | null
  aberto: (p: Part) => boolean
  onClicar: (p: Part) => void
}) {
  const [giro, setGiro] = useState(45)
  const [disponivel, setDisponivel] = useState(0)
  const cena = useRef<HTMLDivElement>(null)
  useImperativeHandle(raiz, () => cena.current!, [])
  useLayoutEffect(() => {
    const el = cena.current!
    const observador = new ResizeObserver(() => setDisponivel(el.clientWidth))
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  const w = mapa.largura * celula, h = mapa.altura * celula
  const perspectiva = Math.max(1400, Math.hypot(w, h) * 1.6)
  const q = enquadrar(w, h, giro, perspectiva, disponivel)
  const { setNodeRef } = useDroppable({ id: 'mapa' })

  useImperativeHandle(chao, () => (clientX: number, clientY: number) => {
    const el = cena.current!
    const r = el.getBoundingClientRect()
    const ponto = noChao(clientX - r.left - r.width / 2 - q.x, clientY - r.top - el.clientTop - q.y, q.escala, giro, perspectiva)
    return { x: ponto.x + w / 2, y: ponto.y + h / 2 }
  })

  return (
    <div ref={(el) => { cena.current = el; setNodeRef(el) }} className="relative overflow-hidden rounded-xl border bg-black/30" style={{ height: disponivel ? q.altura : 400 }}>
      {disponivel > 0 && (
        <div className="absolute top-0 left-1/2 transform-3d"
          style={{ transform: `translate(${q.x}px, ${q.y}px) scale3d(${q.escala}, ${q.escala}, ${q.escala}) perspective(${perspectiva}px) rotateX(${INCLINACAO}deg) rotateZ(${giro}deg)` }}>
          <div className="absolute transform-3d" style={{ left: -w / 2, top: -h / 2, width: w, height: h }}>
            <Caixa r={{ x: 0, y: 0, w, h }} altura={14} base={-14} lado="bg-[#4a2f1c]" />
            <div className={cn('absolute inset-0 bg-card', fundo.className)} style={fundo.style} />
            {areas.map((a) => (
              <div key={a.id} className={cn('pointer-events-none absolute rounded-lg border-2 p-1 text-xs leading-none font-semibold', a.classe)}
                style={{ left: a.x * celula, top: a.y * celula, width: a.largura * celula, height: a.altura * celula, transform: 'translateZ(0.5px)' }}>
                <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap">{a.nome}</span>
              </div>
            ))}
            {previa && (
              <div className={cn('pointer-events-none absolute rounded-md border-2 border-dashed',
                previa.livre ? 'border-primary bg-primary/30' : 'border-destructive bg-destructive/30')}
                style={{ left: previa.x * celula, top: previa.y * celula, width: previa.peca.tamanho.largura * celula, height: previa.peca.tamanho.altura * celula, transform: 'translateZ(2px)' }} />
            )}
            <Paredes areas={areas} celula={celula} giro={giro} />
            {obstaculos.map((o) => <Obstaculo key={o.id} o={o} celula={celula} />)}
            {previa?.livre && (
              <Miniatura fantasma p={{ ...previa.peca, pos: { x: previa.x, y: previa.y } }} celula={celula} giro={giro} vez={false} aberta={false} />
            )}
            {pecas.map((p) => (
              <Miniatura key={p.id} p={p} celula={celula} giro={giro} vez={p.id === vezId} aberta={aberto(p)} onClick={() => onClicar(p)} />
            ))}
          </div>
        </div>
      )}
      <div className="absolute top-2 right-2 flex gap-1">
        <Button variant="secondary" size="icon-sm" aria-label="Girar para a esquerda" title="Girar para a esquerda" onClick={() => setGiro((g) => g - 45)}><RotateCcw /></Button>
        <Button variant="secondary" size="icon-sm" aria-label="Girar para a direita" title="Girar para a direita" onClick={() => setGiro((g) => g + 45)}><RotateCw /></Button>
      </div>
    </div>
  )
}
