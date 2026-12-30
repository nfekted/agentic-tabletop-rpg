import { useRef, useState } from 'react'
import { Avatar } from '@/components/Avatar'
import { Button } from '@/components/ui/button'
import { DialogAberto } from '@/components/DialogAberto'
import { DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAcao, useJogadores } from '@/hooks/queries'
import { api } from '@/lib/api'
import { IMAGENS_ACEITAS } from '@/lib/utils'

export function AvatarDialog({ nome, onFechar }: { nome: string; onFechar: () => void }) {
  const { data } = useJogadores()
  const j = data?.find((x) => x.nome === nome)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const previa = arquivo ? URL.createObjectURL(arquivo) : null

  const enviar = useAcao(
    () => { const fd = new FormData(); fd.append('arquivo', arquivo!); return api.post(`/jogadores/${nome}/avatar`, fd) },
    [['jogadores']], 'Foto atualizada.',
  )
  const remover = useAcao(() => api.del(`/jogadores/${nome}/avatar`), [['jogadores']], 'Foto removida.')

  return (
    <DialogAberto onFechar={onFechar}>
      <DialogContent className="papel rounded-sm">
        <DialogHeader>
          <DialogTitle>Foto de {nome}</DialogTitle>
          <DialogDescription>Aparece no card do jogador e no modo mapa.</DialogDescription>
        </DialogHeader>
        <div className="mx-auto -rotate-2 bg-(--foto,#f6f2e8) p-2 pb-7 shadow-md">
          {previa
            ? <img src={previa} alt="Prévia" className="size-40 object-cover" />
            : <Avatar nome={nome} v={j?.avatar_v ?? null} className="size-40 rounded-none text-3xl ring-0" />}
        </div>
        <input ref={input} type="file" accept={IMAGENS_ACEITAS} hidden onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
        <Button variant="outline" onClick={() => input.current?.click()}>{arquivo ? arquivo.name : 'Escolher imagem…'}</Button>
        <DialogFooter>
          {j?.avatar_v && <Button variant="outline" disabled={remover.isPending} onClick={() => remover.mutate()}>Remover foto</Button>}
          <Button disabled={!arquivo || enviar.isPending} onClick={() => enviar.mutate(undefined, { onSuccess: onFechar })}>Salvar foto</Button>
        </DialogFooter>
      </DialogContent>
    </DialogAberto>
  )
}
