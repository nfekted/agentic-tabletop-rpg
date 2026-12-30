import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, rectSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Flame, GripVertical, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Icone, type Part } from './Participante'

function Item({ p, suaVez, travado, onRemover }: { p: Part; suaVez: boolean; travado: boolean; onRemover: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.id, disabled: travado })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'papel relative flex w-28 flex-col items-center gap-1 rounded-md p-1.5 text-sm',
        suaVez && '-mt-2 mb-2 outline-3 outline-(--primary-mesa) outline-solid',
        isDragging && 'z-10 opacity-80 shadow-lg',
      )}
    >
      <div className="flex w-full items-center justify-between">
      <button {...attributes} {...listeners} disabled={travado}
        className="cursor-grab touch-none text-muted-foreground enabled:hover:text-foreground disabled:opacity-30" aria-label="Arrastar para reordenar">
        <GripVertical className="size-4" />
      </button>
      <span className="flex items-center gap-0.5 font-heading text-lg leading-none font-bold tabular-nums">
        {suaVez && <Flame className="size-4 text-(--carimbo)" />}{p.ordem}
      </span>
      <Button variant="ghost" size="icon-xs" disabled={travado} onClick={onRemover} aria-label="Tirar da fila"><X /></Button>
      </div>
      <Icone p={p} className="size-16" />
      <span className="w-full truncate text-center font-hand text-xl leading-6" title={p.nome}>{p.nome}</span>
    </li>
  )
}

// Fila de iniciativa: arraste para reordenar. A posição na lista vira a ordem (1..n).
export function FilaIniciativa({
  participantes, emAndamento, ordemAtual, onSalvar,
}: {
  participantes: Part[]
  emAndamento: boolean
  ordemAtual: number | null
  onSalvar: (ids: string[]) => void
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const fila = participantes.filter((p) => p.ordem).sort((a, b) => a.ordem! - b.ordem!)
  const semOrdem = participantes.filter((p) => !p.ordem)
  const ids = fila.map((p) => p.id)

  const aoSoltar = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    onSalvar(arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id))))
  }

  return (
    <section className="space-y-2">
      <h2 className="font-bold">Ordem de iniciativa</h2>
      {fila.length === 0 && <p className="text-sm text-muted-foreground">Adicione participantes à fila abaixo.</p>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={aoSoltar}>
        <SortableContext items={ids} strategy={rectSortingStrategy}>
          <ol className="flex flex-wrap gap-2 pt-2">
            {fila.map((p) => (
              <Item key={p.id} p={p} travado={emAndamento} suaVez={emAndamento && p.ordem === ordemAtual}
                onRemover={() => onSalvar(ids.filter((i) => i !== p.id))} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      {emAndamento && <p className="text-xs text-muted-foreground">A ordem fica travada durante o combate.</p>}
      {semOrdem.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-muted-foreground">Sem ordem (clique para entrar no fim da fila)</p>
          <div className="flex flex-wrap gap-1.5">
            {semOrdem.map((p) => (
              <Button key={p.id} variant="outline" size="sm" onClick={() => onSalvar([...ids, p.id])}>
                <Plus /> {p.nome}
              </Button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
