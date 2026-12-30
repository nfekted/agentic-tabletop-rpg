import { DialogAberto } from '@/components/DialogAberto'
import { DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useMemoria } from '@/hooks/queries'
import { LISTA_SEPARADORES, SEPARADOR } from '@/lib/estilos'
import { Carregando } from '@/components/Carregando'

function Texto({ children }: { children: string }) {
  return (
    <pre className="max-h-[55vh] overflow-y-auto whitespace-pre-wrap break-words pautado rounded-sm border px-3 font-sans text-base leading-7">
      {children || '(vazio)'}
    </pre>
  )
}

function Lista({ itens }: { itens: { arquivo: string; conteudo: string }[] }) {
  if (!itens.length) return <p className="text-sm text-muted-foreground">Nada aqui ainda.</p>
  return (
    <div className="max-h-[55vh] space-y-3 overflow-y-auto">
      {itens.map((i) => (
        <div key={i.arquivo}>
          <p className="mb-1 text-xs font-semibold text-muted-foreground">{i.arquivo}</p>
          <Texto>{i.conteudo}</Texto>
        </div>
      ))}
    </div>
  )
}

export function MemoriaDialog({ nome, onFechar }: { nome: string; onFechar: () => void }) {
  const { data: m } = useMemoria(nome)
  return (
    <DialogAberto onFechar={onFechar}>
      <DialogContent className="papel grid-cols-[minmax(0,1fr)] rounded-sm sm:max-w-2xl">
        <DialogHeader><DialogTitle className="text-2xl font-bold">Memória de {nome}</DialogTitle></DialogHeader>
        {!m ? <Carregando /> : (
          <Tabs defaultValue="mesa">
            <TabsList className={LISTA_SEPARADORES}>
              <TabsTrigger value="mesa" className={SEPARADOR}>Mesa</TabsTrigger>
              <TabsTrigger value="cenas" className={SEPARADOR}>Cenas ({m.cenas.length})</TabsTrigger>
              <TabsTrigger value="rodadas" className={SEPARADOR}>Rodadas ({m.rodadas.length})</TabsTrigger>
              <TabsTrigger value="atual" className={SEPARADOR}>Rodada atual</TabsTrigger>
            </TabsList>
            <TabsContent value="mesa"><Texto>{m.mesa}</Texto></TabsContent>
            <TabsContent value="cenas"><Lista itens={m.cenas} /></TabsContent>
            <TabsContent value="rodadas"><Lista itens={m.rodadas} /></TabsContent>
            <TabsContent value="atual"><Texto>{m.rodada_atual}</Texto></TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </DialogAberto>
  )
}
