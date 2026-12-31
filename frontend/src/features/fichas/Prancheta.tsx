import { Avatar } from '@/components/Avatar'
import { useJogadores } from '@/hooks/queries'
import type { Ficha } from '@/lib/types'

type Base = Ficha['base']

// rótulo "impresso" no formulário
const IMPRESSO = 'text-xs font-bold tracking-widest text-muted-foreground uppercase'

// Aba Base como ficha cadastral presa numa prancheta.
export function Prancheta({ nome, valores, onChange }: { nome: string; valores: Base; onChange: (v: Base) => void }) {
  const v = useJogadores().data?.find((j) => j.nome === nome)?.avatar_v ?? null

  const linha = (chave: keyof Base, dica: string) => (
    <input id={`campo-${chave}`} className="w-full min-w-0 outline-none focus-visible:border-ring!" placeholder={dica}
      value={valores[chave] ?? ''} onChange={(e) => onChange({ ...valores, [chave]: e.target.value })} />
  )
  const pautas = (chave: keyof Base, dica: string, rows: number, umParagrafo?: boolean) => (
    <textarea id={`campo-${chave}`} rows={rows} className="field-sizing-content w-full outline-none" placeholder={dica}
      value={valores[chave] ?? ''}
      onChange={(e) => onChange({ ...valores, [chave]: umParagrafo ? e.target.value.replace(/\n/g, ' ') : e.target.value })} />
  )

  return (
    <div className="prancheta">
      <span aria-hidden className="presilha" />
      <div className="folha space-y-4">
        <p className="border-b-2 border-foreground pb-1 text-center font-heading text-xl font-bold">Ficha cadastral</p>

        <div className="flex flex-col items-start gap-4 sm:flex-row">
          <div className="-rotate-2 bg-white p-1.5 shadow-md">
            <Avatar nome={nome} v={v} className="h-36 w-28 rounded-none text-2xl ring-0" />
          </div>
          <div className="w-full min-w-0 flex-1 space-y-4">
            <div>
              <label htmlFor="campo-nome" className={IMPRESSO}>Nome</label>
              {linha('nome', 'Nome do personagem')}
            </div>
            <div>
              <label htmlFor="campo-classe" className="flex items-end gap-2">
                <span aria-hidden className={`${IMPRESSO} relative`}>
                  Profissão
                  <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="absolute -left-[4%] top-0 h-full w-[108%] text-foreground">
                    <path d="M1 13C25 8 62 14 99 7M3 9C34 14 70 6 97 12" fill="none" stroke="currentColor" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
                  </svg>
                </span>
                <span className="-translate-y-1 -rotate-6 font-hand text-2xl leading-none font-bold">Classe</span>
              </label>
              {linha('classe', 'Ex.: Guerreiro, Mago, Ladino')}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="campo-passado_origem" className={IMPRESSO}>Passado / origem</label>
          {pautas('passado_origem', 'Uma frase sobre quem ele é e sua motivação', 2, true)}
        </div>
        <div>
          <label htmlFor="campo-detalhes_adicionais" className={IMPRESSO}>Detalhes adicionais</label>
          {pautas('detalhes_adicionais', 'Idade, aparência e outras características', 3)}
        </div>
        <div>
          <label htmlFor="campo-missoes_anteriores" className={IMPRESSO}>Missões anteriores</label>
          {pautas('missoes_anteriores', 'Resumo das missões passadas (o “Encerrar mesa” acrescenta aqui)', 3)}
        </div>
      </div>
    </div>
  )
}
