import { Pencil } from 'lucide-react'
import { Avatar } from '@/components/Avatar'
import { DialogAberto } from '@/components/DialogAberto'
import { StatusBars } from '@/components/StatusBars'
import { Button } from '@/components/ui/button'
import { DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useFicha, useFichaMd, useJogadores } from '@/hooks/queries'
import { LISTA_SEPARADORES, SEPARADOR } from '@/lib/estilos'
import type { Habilidade as DadosHabilidade, Item } from '@/lib/types'
import { useUi } from '@/lib/ui-context'

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="border-b text-lg font-bold">{titulo}</h3>
      {children}
    </section>
  )
}

// campo preenchido numa linha da folha; em branco não aparece
function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  if (!valor.trim()) return null
  return (
    <p className="border-b">
      <span className="mr-2 text-sm font-bold text-muted-foreground">{rotulo}</span>
      <span className="font-hand text-2xl whitespace-pre-wrap break-words">{valor}</span>
    </p>
  )
}

function ListaItens({ titulo, itens }: { titulo: string; itens: Item[] }) {
  if (!itens.length) return null
  return (
    <Secao titulo={titulo}>
      {itens.map((it, i) => {
        const detalhes = [
          it.dano && `dano ${it.dano}`,
          it.alcance && `alcance ${it.alcance}`,
          it.porcentagem_crit != null && `crítico ${it.porcentagem_crit}%`,
          it.multiplicador_critico != null && `×${it.multiplicador_critico}`,
          it.maos != null && `mãos ${it.maos}`,
          it.peso != null && `peso ${it.peso}`,
        ].filter(Boolean).join(' · ')
        return (
          <div key={i}>
            <span className="font-hand text-2xl leading-7">{it.nome}</span>
            {detalhes && <span className="ml-2 text-sm text-muted-foreground">{detalhes}</span>}
            {it.descricao && <p className="font-hand text-xl leading-6 text-muted-foreground">{it.descricao}</p>}
          </div>
        )
      })}
    </Secao>
  )
}

// só nome e custo; a descrição abre ao clicar
function Habilidade({ nome, custo, descricao }: DadosHabilidade) {
  const titulo = (
    <>
      <b className="font-heading text-lg">{nome}</b>
      {custo && <span className="ml-2 text-sm font-bold text-(--carimbo)">{custo}</span>}
    </>
  )
  if (!descricao) return <p className="pl-4">{titulo}</p>
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-baseline">
        <span aria-hidden className="w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90">▸</span>
        <span>{titulo}</span>
      </summary>
      <p className="pl-4 font-hand text-xl leading-6">{descricao}</p>
    </details>
  )
}

export function FichaView({ nome, onFechar }: { nome: string; onFechar: () => void }) {
  const { data: f } = useFicha(nome)
  const { data: md } = useFichaMd(nome)
  const j = useJogadores().data?.find((x) => x.nome === nome)
  const { abrir } = useUi()

  const habilidades = f ? [
    { titulo: 'Habilidades', lista: f.habilidades.habilidades },
    { titulo: 'Poderes', lista: f.habilidades.poderes },
    { titulo: 'Passivas', lista: f.habilidades.passivas },
  ].filter((b) => b.lista.length) : []

  return (
    <DialogAberto onFechar={onFechar}>
      {/* no computador o topo fica parado e só a aba rola; em tela estreita rola tudo */}
      <DialogContent className="papel max-h-[90vh] overflow-y-auto rounded-sm sm:flex sm:h-[90vh] sm:max-w-3xl sm:flex-col sm:overflow-hidden sm:p-7">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">Ficha de personagem</DialogTitle>
        </DialogHeader>
        {!f ? <p className="flex-1">Carregando…</p> : (
          <>
            <div className="flex flex-col items-start gap-4 sm:flex-row">
              <div className="-rotate-3 bg-(--foto,#f6f2e8) p-1.5 pb-4 shadow-md">
                <Avatar nome={nome} v={j?.avatar_v ?? null} className="size-24 rounded-none text-2xl ring-0" />
              </div>
              <div className="w-full min-w-0 flex-1 space-y-1">
                <Linha rotulo="Nome" valor={f.base.nome || nome} />
                <Linha rotulo="Classe" valor={f.base.classe} />
                <Linha rotulo="Modificadores" valor={f.modificadores} />
                {j?.situacao && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {j.situacao.split(', ').map((s) => <span key={s} className="carimbo">{s}</span>)}
                  </div>
                )}
              </div>
              <div className="w-full sm:w-52">
                <StatusBars status={f.status} compacto />
              </div>
            </div>

            <Tabs defaultValue="jogo" className="min-h-0 flex-1">
              <TabsList className={LISTA_SEPARADORES}>
                <TabsTrigger value="jogo" className={SEPARADOR}>Em jogo</TabsTrigger>
                <TabsTrigger value="historia" className={SEPARADOR}>História</TabsTrigger>
              </TabsList>

              <TabsContent value="jogo" className="min-h-0 space-y-5 pt-2 pr-1 sm:overflow-y-auto">
                {f.atributos.length > 0 && (
                  <div className="flex flex-wrap justify-around gap-3">
                    {f.atributos.map((a) => (
                      <div key={a.nome} className="flex flex-col items-center gap-1">
                        <span className="flex size-16 items-center justify-center rounded-[48%_52%_50%_50%/52%_48%_52%_48%] border-2 border-foreground font-hand text-3xl">
                          {a.valor}
                        </span>
                        <b className="font-heading">{a.nome}</b>
                      </div>
                    ))}
                  </div>
                )}

                {f.pericias.length > 0 && (
                  <Secao titulo="Perícias">
                    <div className="grid gap-x-5 sm:grid-cols-3">
                      {f.pericias.map((p, i) => (
                        <p key={i} className="flex min-w-0 items-baseline gap-2">
                          <span className="size-2 shrink-0 rounded-full bg-foreground" />
                          <span className="min-w-0 font-hand text-2xl leading-7 break-words">{p.nome}</span>
                          <span className="ml-auto text-xs text-muted-foreground">{p.valor}</span>
                        </p>
                      ))}
                    </div>
                  </Secao>
                )}

                {habilidades.map((b) => (
                  <Secao key={b.titulo} titulo={b.titulo}>
                    {b.lista.map((h, i) => <Habilidade key={i} {...h} />)}
                  </Secao>
                ))}

                <div className="grid gap-6 sm:grid-cols-2">
                  <ListaItens titulo="Equipamento" itens={f.itens.equipamento} />
                  <ListaItens titulo="Mochila" itens={f.itens.mochila} />
                </div>
              </TabsContent>

              <TabsContent value="historia" className="min-h-0 space-y-5 pt-2 pr-1 sm:overflow-y-auto">
                <div className="space-y-2">
                  <Linha rotulo="Origem" valor={f.base.passado_origem} />
                  <Linha rotulo="Personalidade" valor={f.personalidade.tratamento_personalidade} />
                  <Linha rotulo="Medos e gatilhos" valor={f.personalidade.medos_gatilhos} />
                  <Linha rotulo="Detalhes" valor={f.base.detalhes_adicionais} />
                  <Linha rotulo="Missões anteriores" valor={f.base.missoes_anteriores} />
                </div>

                {f.personalidade.segredos_pessoais.trim() && (
                  <div className="rotate-1 bg-[#f3e58a] px-4 py-3 text-[#3b3413] shadow-md">
                    <p className="text-sm font-bold">Segredos</p>
                    <p className="font-hand text-2xl leading-7 whitespace-pre-wrap">{f.personalidade.segredos_pessoais}</p>
                  </div>
                )}

                <details>
                  <summary className="cursor-pointer text-sm font-bold text-muted-foreground">Texto que o agente recebe</summary>
                  <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm leading-relaxed">{md?.markdown ?? 'Carregando…'}</pre>
                </details>
              </TabsContent>
            </Tabs>
          </>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Fechar</Button>
          <Button onClick={() => abrir({ tipo: 'ficha-editar', nome })}><Pencil /> Editar ficha</Button>
        </DialogFooter>
      </DialogContent>
    </DialogAberto>
  )
}
