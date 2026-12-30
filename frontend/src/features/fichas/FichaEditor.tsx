import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { DialogAberto } from '@/components/DialogAberto'
import {
  DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAcao, useFicha, useJogadores, usePadraoFicha } from '@/hooks/queries'
import { api } from '@/lib/api'
import type { Ficha, Itens } from '@/lib/types'
import { CamposFixos, type Campo } from './CamposFixos'
import { HabilidadesEditor } from './HabilidadesEditor'
import { ItensEditor } from './ItensEditor'
import { ListaNomeValor } from './ListaNomeValor'
import { AtributosValores, AvisoSemPadrao, StatusValores } from './ValoresPadrao'
import { Carregando } from '@/components/Carregando'

const CAMPOS_BASE: Campo[] = [
  { chave: 'nome', rotulo: 'Nome', dica: 'Nome do personagem' },
  { chave: 'classe', rotulo: 'Classe', dica: 'Ex.: Guerreiro, Mago, Ladino' },
  { chave: 'passado_origem', rotulo: 'Passado/Origem', dica: 'Uma frase sobre quem ele é e sua motivação' },
  { chave: 'detalhes_adicionais', rotulo: 'Detalhes adicionais', dica: 'Idade, aparência e outras características', multilinha: true },
  { chave: 'missoes_anteriores', rotulo: 'Missões anteriores', dica: 'Resumo das missões passadas (o “Encerrar mesa” acrescenta aqui)', multilinha: true },
]
const CAMPOS_PERSONALIDADE: Campo[] = [
  { chave: 'tratamento_personalidade', rotulo: 'Tratamento/Personalidade', dica: 'Como interage com os outros. Ex.: tímido, mas valente' },
  { chave: 'medos_gatilhos', rotulo: 'Medos/Gatilhos', dica: 'Fobias, traumas, o que tira o personagem do sério' },
  { chave: 'segredos_pessoais', rotulo: 'Segredos pessoais', dica: 'Informações confidenciais de background' },
]

const SEPARADOR = 'h-auto flex-none rounded-b-none border border-b-0 border-border bg-muted px-3 py-1.5 data-active:bg-primary data-active:text-primary-foreground dark:data-active:bg-primary dark:data-active:text-primary-foreground data-active:hover:text-primary-foreground dark:data-active:hover:text-primary-foreground'

// rascunho: ficha ainda não gravada (ex.: gerada pela IA); o rodapé vira "Voltar" / "Criar personagem"
type Rascunho = { onCriar: (f: Ficha) => void; onVoltar: () => void; criando: boolean; bloqueado: boolean }

export function FichaForm({ inicial, nome, aba, onFechar, rascunho }: {
  inicial: Ficha; nome: string; aba?: string; onFechar: () => void; rascunho?: Rascunho
}) {
  const [f, setF] = useState<Ficha>(inicial)
  const { data: padrao } = usePadraoFicha()
  const semPadrao = padrao && !padrao.configurado
  const salvar = useAcao(
    () => api.put<Ficha>(`/fichas/${nome}`, f),
    [['jogadores'], ['ficha', nome], ['ficha-md', nome]],
    'Ficha salva.',
  )
  // a transferência grava as duas fichas na hora, então os itens do rascunho precisam estar iguais aos salvos
  const [itensSalvos, setItensSalvos] = useState<Itens>(inicial.itens)
  const outros = (useJogadores().data ?? []).map((j) => j.nome).filter((n) => n !== nome)
  const itensAlterados = JSON.stringify(f.itens) !== JSON.stringify(itensSalvos)
  const transferir = useAcao(
    (v: { zona: 'equipamento' | 'mochila'; indice: number; destino: string }) =>
      api.post<{ itens: Itens; destino: string }>(`/fichas/${nome}/itens/transferir`, { ...v, nome: f.itens[v.zona][v.indice].nome }),
    [['ficha', nome], ['ficha-md', nome], ['sessao']],
    (r) => `Item passado para ${r.destino}.`,
  )

  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="mods">Modificadores (separados por vírgula)</Label>
        <Input id="mods" value={f.modificadores} onChange={(e) => setF({ ...f, modificadores: e.target.value })} placeholder="Envenenado, +2 Força" />
      </div>
      <Tabs defaultValue={aba ?? 'base'}>
        <TabsList className="w-full justify-start gap-1 overflow-x-auto rounded-none border-b bg-transparent p-0 group-data-horizontal/tabs:h-auto">
          <TabsTrigger value="base" className={SEPARADOR}>Base</TabsTrigger>
          <TabsTrigger value="status" className={SEPARADOR}>Status</TabsTrigger>
          <TabsTrigger value="geral" className={SEPARADOR}>Atributos e perícias</TabsTrigger>
          <TabsTrigger value="habilidades" className={SEPARADOR}>Habilidades</TabsTrigger>
          <TabsTrigger value="itens" className={SEPARADOR}>Itens</TabsTrigger>
          <TabsTrigger value="personalidade" className={SEPARADOR}>Personalidade</TabsTrigger>
        </TabsList>
        <TabsContent value="base" className="pt-2">
          <CamposFixos campos={CAMPOS_BASE} valores={f.base} onChange={(v) => setF({ ...f, base: v as Ficha['base'] })} />
        </TabsContent>
        <TabsContent value="status" className="pt-2">
          {semPadrao ? <AvisoSemPadrao /> : <StatusValores status={f.status} onChange={(status) => setF({ ...f, status })} />}
        </TabsContent>
        <TabsContent value="geral" className="grid gap-3 pt-2 md:grid-cols-2">
          {semPadrao
            ? <AvisoSemPadrao />
            : <AtributosValores atributos={f.atributos} onChange={(atributos) => setF({ ...f, atributos })} />}
          <ListaNomeValor titulo="Perícias" itens={f.pericias} rotuloAdicionar="Perícia" exemploNome="Espada" exemploValor="Treinado"
            onChange={(pericias) => setF({ ...f, pericias })} />
        </TabsContent>
        <TabsContent value="habilidades" className="pt-2">
          <HabilidadesEditor valor={f.habilidades} onChange={(habilidades) => setF({ ...f, habilidades })} />
        </TabsContent>
        <TabsContent value="itens" className="pt-2">
          <ItensEditor valor={f.itens} onChange={(itens) => setF({ ...f, itens })}
            transferencia={{
              outros,
              bloqueio: rascunho ? 'Crie o personagem antes de passar itens'
                : itensAlterados ? 'Salve a ficha antes de passar itens' : transferir.isPending ? 'Aguarde…' : null,
              onEscolher: (zona, indice, destino) => transferir.mutate({ zona, indice, destino }, {
                onSuccess: (r) => { setItensSalvos(r.itens); setF((x) => ({ ...x, itens: r.itens })) },
              }),
            }} />
        </TabsContent>
        <TabsContent value="personalidade" className="pt-2">
          <CamposFixos multilinha campos={CAMPOS_PERSONALIDADE} valores={f.personalidade}
            onChange={(v) => setF({ ...f, personalidade: v as Ficha['personalidade'] })} />
        </TabsContent>
      </Tabs>
      <DialogFooter>
        {rascunho ? (
          <>
            <Button variant="outline" disabled={rascunho.criando} onClick={rascunho.onVoltar}>Voltar à descrição</Button>
            <Button disabled={rascunho.criando || rascunho.bloqueado} onClick={() => rascunho.onCriar(f)}>Criar personagem</Button>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={onFechar}>Fechar</Button>
            <Button disabled={salvar.isPending} onClick={() => salvar.mutate(undefined, { onSuccess: (r) => { setItensSalvos(r.itens); setF((x) => ({ ...x, itens: r.itens })) } })}>Salvar ficha</Button>
          </>
        )}
      </DialogFooter>
    </>
  )
}

export function FichaEditor({ nome, aba, onFechar }: { nome: string; aba?: string; onFechar: () => void }) {
  const { data, isLoading } = useFicha(nome)
  return (
    <DialogAberto onFechar={onFechar}>
      <DialogContent className="papel max-h-[90vh] grid-cols-[minmax(0,1fr)] overflow-y-auto rounded-sm sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">Ficha de {nome}</DialogTitle>
          <DialogDescription>Preencha os campos; o que ficar em branco não vai para o prompt do agente.</DialogDescription>
        </DialogHeader>
        {isLoading || !data ? <Carregando /> : <FichaForm inicial={data} nome={nome} aba={aba} onFechar={onFechar} />}
      </DialogContent>
    </DialogAberto>
  )
}
