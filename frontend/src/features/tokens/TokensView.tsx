import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ImagePlus, Plus, Skull, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useAcao, usePadraoFicha, useTokens } from '@/hooks/queries'
import { api, tokenImagemUrl } from '@/lib/api'
import { LISTA_SEPARADORES, SEPARADOR } from '@/lib/estilos'
import type { FichaToken, TokenCategoria } from '@/lib/types'
import { AtributosValores, AvisoSemPadrao, StatusValores } from '@/features/fichas/ValoresPadrao'
import { Carregando } from '@/components/Carregando'
import { IMAGENS_ACEITAS, cn, semTxt } from '@/lib/utils'

function TokenThumb({ categoria, arquivo, tem, className }: { categoria: string; arquivo: string; tem: boolean; className?: string }) {
  return tem ? (
    <img src={tokenImagemUrl(categoria, arquivo)} alt="" className={cn('size-10 shrink-0 rounded-lg object-cover ring-1 ring-border', className)} />
  ) : (
    <div className={cn('flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground', className)}>
      <Skull className="size-4" />
    </div>
  )
}

function Editor({ categoria, arquivo, temImagem }: { categoria: string; arquivo: string; temImagem: boolean }) {
  const url = `/tokens/${categoria}/${encodeURIComponent(arquivo)}`
  const { data } = useQuery({ queryKey: ['token', categoria, arquivo], gcTime: 0, queryFn: () => api.get<{ conteudo: string }>(url) })
  const [texto, setTexto] = useState<string | null>(null)
  const [ficha, setFicha] = useState<FichaToken | null>(null)
  const [bust, setBust] = useState(0)
  const { data: padrao } = usePadraoFicha()
  const comFicha = categoria !== 'item'
  const { data: fichaSalva } = useQuery({
    queryKey: ['token-ficha', categoria, arquivo], gcTime: 0, enabled: comFicha,
    queryFn: () => api.get<FichaToken>(`${url}/ficha`),
  })
  const f = ficha ?? fichaSalva
  const input = useRef<HTMLInputElement>(null)

  const salvar = useAcao(async () => {
    if (texto !== null) await api.put(url, { conteudo: texto })
    if (ficha) await api.put(`${url}/ficha`, ficha)
  }, [['token', categoria, arquivo], ['token-ficha', categoria, arquivo]], 'Token salvo.')
  const excluir = useAcao(() => api.del(url), [['tokens']], 'Token excluído.')
  const enviarImg = useAcao((f: File) => { const fd = new FormData(); fd.append('imagem', f); return api.post(`${url}/imagem`, fd) },
    [['tokens']], () => { setBust(Date.now()); return 'Imagem atualizada.' })
  const removerImg = useAcao(() => api.del(`${url}/imagem`), [['tokens']], 'Imagem removida.')

  return (
    <div className="papel flex flex-1 flex-col gap-3 self-start rounded-sm p-4 sm:p-6">
      <div className="flex items-center gap-3">
        {temImagem
          ? <img src={tokenImagemUrl(categoria, arquivo, bust)} alt="" className="size-28 rounded-md object-cover ring-1 ring-border" />
          : <div className="flex size-28 items-center justify-center rounded-md bg-muted text-muted-foreground"><Skull /></div>}
        <div className="space-y-1.5">
          <p className="font-heading text-2xl font-bold">{semTxt(arquivo)}</p>
          <input ref={input} type="file" accept={IMAGENS_ACEITAS} hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) enviarImg.mutate(f); e.target.value = '' }} />
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" onClick={() => input.current?.click()}><ImagePlus /> Imagem</Button>
            {temImagem && <Button size="sm" variant="ghost" onClick={() => removerImg.mutate()}>Remover</Button>}
          </div>
        </div>
      </div>
      <Textarea value={texto ?? data?.conteudo ?? ''} onChange={(e) => setTexto(e.target.value)} rows={14}
        className="legivel min-h-60 flex-1" disabled={!data} placeholder="Anotações, ficha ou prompt pronto para copiar…" />
      {comFicha && (padrao && !padrao.configurado ? <AvisoSemPadrao /> : f && (
        <div className="grid gap-3 md:grid-cols-2">
          <section className="space-y-2 rounded-xl border p-3">
            <h3 className="text-sm font-semibold">Status</h3>
            <StatusValores status={f.status} onChange={(status) => setFicha({ ...f, status })} />
          </section>
          <AtributosValores atributos={f.atributos} onChange={(atributos) => setFicha({ ...f, atributos })} />
        </div>
      ))}
      <div className="flex gap-2">
        <Button disabled={(texto === null && ficha === null) || salvar.isPending} onClick={() => salvar.mutate()}>Salvar</Button>
        <Button variant="outline" className="ml-auto" onClick={() => excluir.mutate()}><Trash2 /> Excluir</Button>
      </div>
    </div>
  )
}

function Categoria({ id, cat }: { id: string; cat: TokenCategoria }) {
  const [sel, setSel] = useState<string | null>(null)
  const [novo, setNovo] = useState('')
  const atual = cat.arquivos.find((a) => a.arquivo === sel) ?? cat.arquivos[0]
  const criar = useAcao(() => api.post<{ arquivo: string }>(`/tokens/${id}`, { nome: novo }), [['tokens']], 'Token criado.')

  return (
    <div className="grid gap-5 md:grid-cols-[18rem_1fr] xl:grid-cols-[26rem_1fr]">
      <div className="space-y-2">
        <div className="grid max-h-72 grid-cols-2 content-start gap-3 overflow-y-auto p-1 md:max-h-[70vh] xl:grid-cols-3">
          {cat.arquivos.map((a) => (
            <button key={a.arquivo} onClick={() => setSel(a.arquivo)}
              className={cn('flex flex-col items-center gap-1 rounded-lg border-2 bg-card p-1.5 text-sm transition-transform motion-safe:hover:-translate-y-0.5', atual?.arquivo === a.arquivo && 'border-primary')}>
              <TokenThumb categoria={id} arquivo={a.arquivo} tem={a.tem_imagem} className="aspect-square size-auto w-full" />
              <span className="w-full truncate text-center font-heading">{semTxt(a.arquivo)}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          <Input value={novo} onChange={(e) => setNovo(e.target.value)} placeholder={`Novo ${cat.rotulo.toLowerCase()}`}
            onKeyDown={(e) => e.key === 'Enter' && novo.trim() && criar.mutate(undefined, { onSuccess: (r) => { setNovo(''); setSel(r.arquivo) } })} />
          <Button size="icon" variant="secondary" aria-label="Criar" disabled={!novo.trim() || criar.isPending}
            onClick={() => criar.mutate(undefined, { onSuccess: (r) => { setNovo(''); setSel(r.arquivo) } })}><Plus /></Button>
        </div>
      </div>
      {atual
        ? <Editor key={`${id}/${atual.arquivo}`} categoria={id} arquivo={atual.arquivo} temImagem={atual.tem_imagem} />
        : <p className="text-sm text-muted-foreground">Nada aqui ainda — crie o primeiro.</p>}
    </div>
  )
}

export function TokensView() {
  const { data } = useTokens()
  if (!data) return <Carregando />
  const ids = Object.keys(data)
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Bestiário</h1>
        <p className="text-sm text-muted-foreground">Inimigos, NPCs e itens: anotações e imagens reutilizáveis. No modo mapa entram como cópias isoladas.</p>
      </div>
      <Tabs defaultValue={ids[0]}>
        <TabsList className={LISTA_SEPARADORES}>{ids.map((id) => <TabsTrigger key={id} value={id} className={SEPARADOR}>{data[id].rotulo} ({data[id].arquivos.length})</TabsTrigger>)}</TabsList>
        {ids.map((id) => <TabsContent key={id} value={id} className="pt-2"><Categoria id={id} cat={data[id]} /></TabsContent>)}
      </Tabs>
    </div>
  )
}
