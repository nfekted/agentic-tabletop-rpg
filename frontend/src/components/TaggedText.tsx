import { Brain, CircleHelp, Megaphone, Swords } from 'lucide-react'
import { parseTags } from '@/lib/tags'
import { cn } from '@/lib/utils'

const icone = 'mr-1.5 inline size-3.5 align-[-0.125em]'

// Renderiza uma resposta de agente com as tags ([fala], [acao]...) já formatadas.
export function TaggedText({ texto, className, plano }: { texto: string; className?: string; plano?: boolean }) {
  if (plano) return <span className={cn('whitespace-pre-wrap break-words', className)}>{texto}</span>
  const segs = parseTags(texto)
  return (
    <span className={cn('whitespace-pre-wrap break-words', className)}>
      {segs.map((s, i) => {
        if (s.tipo === 'pensamento')
          return (
            <em key={i} className="block text-muted-foreground">
              <Brain className={icone} aria-label="Pensamento" />{s.texto}
            </em>
          )
        if (s.tipo === 'acao')
          return (
            <em key={i} className="block text-(--cor-acao)">
              <Swords className={icone} aria-label="Ação" />{s.texto}
            </em>
          )
        if (s.tipo === 'chamar')
          return (
            <span key={i} className="block text-(--cor-chamar)">
              <Megaphone className={icone} aria-label="Chamada" />{s.texto}
            </span>
          )
        if (s.tipo === 'duvida')
          return (
            <span key={i} className="block text-(--cor-duvida)">
              <CircleHelp className={icone} aria-label="Pergunta" />{s.texto}
            </span>
          )
        return <span key={i} className="block">“{s.texto}”</span>
      })}
    </span>
  )
}
