import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, FileText, Play, Plus, Swords, Square, StepForward } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Carregando } from '@/components/Carregando'
import { DialogAberto } from '@/components/DialogAberto'
import {
  DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { AcaoMestre } from '@/features/mesa/AcaoMestre'
import { FilaRequests } from '@/features/mesa/FilaRequests'
import { Historico } from '@/features/mesa/Historico'
import { Pendencias } from '@/features/mesa/Pendencias'
import { AtributosValores, StatusValores } from '@/features/fichas/ValoresPadrao'
import { useJogadores, useSessao, useTokens, useTurno } from '@/hooks/queries'
import { gsap, semMovimento, useGSAP } from '@/lib/animacao'
import { api } from '@/lib/api'
import type { TurnoEstado, TurnoToken } from '@/lib/types'
import { semTxt } from '@/lib/utils'
import { Mapa } from './Mapa'
import { ResumoCombateDialog } from './ResumoCombateDialog'
import { FilaIniciativa } from './FilaIniciativa'
import type { Part } from './Participante'

// Faixa de quem está na vez; o `key` por participante faz a entrada repetir a cada turno.
function FaixaVez({ nome }: { nome: string }) {
  const faixa = useRef<HTMLParagraphElement>(null)
  useGSAP(() => {
    if (!semMovimento()) gsap.from(faixa.current, { y: -24, scale: 1.4, opacity: 0, duration: 0.45, ease: 'back.out(2)', clearProps: 'all' })
  })
  return (
    <p ref={faixa} className="papel mx-auto w-fit -rotate-1 rounded-sm px-8 py-1.5 font-heading text-xl font-bold" role="status">
      Vez de {nome}
    </p>
  )
}

function FichaTokenDialog({ token, onFechar, onSalvar }: {
  token: TurnoToken; onFechar: () => void; onSalvar: (f: TurnoToken['ficha_dados']) => void
}) {
  const [f, setF] = useState(token.ficha_dados)
  return (
    <DialogAberto onFechar={onFechar}>
      <DialogContent className="papel max-h-[90vh] overflow-y-auto rounded-sm sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{token.tipo_icone} {token.nome_exibicao}</DialogTitle>
          <DialogDescription>Cópia usada neste combate — editar aqui não altera o token original.</DialogDescription>
        </DialogHeader>
        <Textarea rows={10} value={f.conteudo} onChange={(e) => setF({ ...f, conteudo: e.target.value })} className="legivel" />
        {token.categoria !== 'item' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <section className="space-y-2 rounded-xl border p-3">
              <h3 className="text-sm font-semibold">Status</h3>
              <StatusValores status={f.status} onChange={(status) => setF({ ...f, status })} />
            </section>
            <AtributosValores atributos={f.atributos ?? []} onChange={(atributos) => setF({ ...f, atributos })} />
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button onClick={() => { onSalvar(f); onFechar() }}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </DialogAberto>
  )
}

type AcaoTurno = () => Promise<TurnoEstado & { ok?: boolean; mensagem?: string; combate?: { sugerir: boolean } }>

export function TurnoView() {
  const qc = useQueryClient()
  const { data: estado } = useTurno()
  const { data: jogadores = [] } = useJogadores()
  const { data: sessao } = useSessao()
  const { data: catalogo } = useTokens()
  const [cat, setCat] = useState<string>('')
  const [arq, setArq] = useState<string>('')
  const [fichaToken, setFichaToken] = useState<string | null>(null)
  const [resumo, setResumo] = useState<'ciclo' | 'encerrar' | null>(null)

  // toda ação do turno devolve o estado completo (ou { ok, mensagem, ...estado })
  const acao = useMutation({
    mutationFn: (fn: AcaoTurno) => fn(),
    onSuccess: (r) => {
      qc.setQueryData(['turno'], { ativo: r.ativo, turno: r.turno, empates: r.empates })
      if (r.mensagem) (r.ok === false ? toast.warning : toast)(r.mensagem.replaceAll('**', ''))
      if (r.combate?.sugerir) setResumo('ciclo')
    },
  })
  const run = (fn: AcaoTurno) => acao.mutate(fn)

  if (!estado) return <Carregando />

  if (!estado.ativo || !estado.turno)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
        <Swords className="size-12 text-primary" />
        <h1 className="text-xl font-semibold">Modo mapa</h1>
        <p className="text-sm text-muted-foreground">
          Mapa da cena com áreas, ordem de iniciativa e tokens de inimigos, NPCs e itens.
        </p>
        <Button size="lg" onClick={() => run(() => api.post('/turno/iniciar'))}><Play /> Iniciar modo mapa</Button>
      </div>
    )

  const t = estado.turno
  const participantes: Part[] = [
    ...t.personagens.map((p): Part => ({
      id: p.id, tipo: 'personagem', nome: p.nome, ordem: p.ordem, pos: p.pos, tamanho: p.tamanho,
      jogador: jogadores.find((j) => j.nome === p.nome), fala: sessao?.ultima_fala[p.nome],
    })),
    ...t.tokens.map((k): Part => ({
      id: k.id, tipo: 'token', nome: k.nome_exibicao, ordem: k.ordem, pos: k.pos, tamanho: k.tamanho, token: k,
      imagem: catalogo?.[k.categoria]?.arquivos.find((a) => a.arquivo === k.arquivo)?.tem_imagem,
    })),
  ]
  const daVez = t.em_andamento ? participantes.find((p) => p.ordem === t.ordem_atual) : undefined
  const token = t.tokens.find((k) => k.id === fichaToken)
  const arquivos = cat ? (catalogo?.[cat]?.arquivos ?? []) : []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold">Modo mapa</h1>
        <Button disabled={estado.empates.length > 0 || acao.isPending} onClick={() => run(() => api.post('/turno/proxima'))}>
          {t.em_andamento ? <StepForward /> : <Play />} {t.em_andamento ? 'Próximo turno' : 'Iniciar turnos'}
        </Button>
        {t.em_andamento && <Button variant="outline" onClick={() => setResumo('ciclo')}><FileText /> Resumir combate</Button>}
        <Button variant="outline" onClick={() => (t.em_andamento ? setResumo('encerrar') : run(() => api.del('/turno')))}><Square /> Encerrar modo</Button>
      </div>
      {estado.empates.length > 0 && (
        <p className="flex items-center gap-2 rounded-lg border border-primary/50 bg-primary/10 p-2 text-sm text-(--cor-acao)">
          <AlertTriangle className="size-4" /> Empate na(s) ordem(ns) {estado.empates.join(', ')}. Defina ordens distintas.
        </p>
      )}

      <div className="space-y-4">
          <FilaIniciativa
            participantes={participantes} emAndamento={t.em_andamento} ordemAtual={t.ordem_atual}
            onSalvar={(ids) => run(() => api.put('/turno/fila', { ids }))}
          />
          <section className="flex flex-wrap items-center gap-3">
            <h2 className="font-bold">Adicionar token ao combate</h2>
            <div className="flex max-w-xl flex-1 flex-wrap gap-1.5">
              <Select value={cat} onValueChange={(v) => { setCat(v ?? ''); setArq('') }}>
                <SelectTrigger className="min-w-28 flex-1"><SelectValue placeholder="Categoria" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(catalogo ?? {}).map(([id, c]) => <SelectItem key={id} value={id}>{c.rotulo}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={arq} onValueChange={(v) => setArq(v ?? '')} disabled={!cat}>
                <SelectTrigger className="min-w-28 flex-1"><SelectValue placeholder="Token" /></SelectTrigger>
                <SelectContent>
                  {arquivos.map((a) => <SelectItem key={a.arquivo} value={a.arquivo}>{semTxt(a.arquivo)}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button variant="secondary" disabled={!arq} onClick={() => run(() => api.post('/turno/tokens', { categoria: cat, arquivo: arq }))}>
                <Plus /> Adicionar
              </Button>
            </div>
          </section>

        {daVez && <FaixaVez key={daVez.id} nome={daVez.nome} />}

        <Mapa
          mapa={t.mapa}
          areas={t.areas}
          participantes={participantes}
          acoes={{
            ordemAtual: t.ordem_atual, emAndamento: t.em_andamento,
            onFicha: (p) => setFichaToken(p.id),
            onRemoverToken: (p) => run(() => api.del(`/turno/tokens/${p.id}`)),
          }}
          onCriarMapa={(largura, altura) => run(() => api.post('/turno/mapa', { largura, altura }))}
          onExcluirMapa={() => run(() => api.del('/turno/mapa'))}
          onRedimensionarMapa={(tamanho) => run(() => api.put('/turno/mapa', tamanho))}
          onAparencia={(aparencia) => run(() => api.put('/turno/mapa/aparencia', aparencia))}
          onEnviarImagem={(f) => run(() => { const fd = new FormData(); fd.append('imagem', f); return api.post('/turno/mapa/imagem', fd) })}
          onRemoverImagem={() => run(() => api.del('/turno/mapa/imagem'))}
          onPosicionar={(pid, pos) => run(() => pos
            ? api.put(`/turno/participantes/${pid}/posicao`, pos)
            : api.del(`/turno/participantes/${pid}/posicao`))}
          onRedimensionar={(pid, tamanho) => run(() => api.put(`/turno/participantes/${pid}/tamanho`, tamanho))}
          onCriarArea={(area) => run(() => api.post('/turno/areas', area))}
          onExcluirArea={(id) => run(() => api.del(`/turno/areas/${id}`))}
          obstaculos={t.obstaculos}
          onCriarObstaculo={(o) => run(() => api.post('/turno/obstaculos', o))}
          onExcluirObstaculo={(id) => run(() => api.del(`/turno/obstaculos/${id}`))}
        />
      </div>

      <FilaRequests />
      <Pendencias />
      <div className="grid gap-6 lg:grid-cols-2">
        <AcaoMestre />
        <Historico />
      </div>

      {resumo && (
        <ResumoCombateDialog
          encerrar={resumo === 'encerrar'} onFechar={() => setResumo(null)}
          onConcluir={() => { const encerrar = resumo === 'encerrar'; setResumo(null); if (encerrar) run(() => api.del('/turno')) }}
        />
      )}
      {token && (
        <FichaTokenDialog
          key={token.id} token={token} onFechar={() => setFichaToken(null)}
          onSalvar={(f) => run(() => api.put(`/turno/tokens/${token.id}/ficha`, f))}
        />
      )}
    </div>
  )
}
