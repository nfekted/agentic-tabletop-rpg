// Cada tema é um arquivo em src/themes/; a escolha fica só neste navegador.
export const TEMAS = [
  { id: 'mesa', nome: 'Mesa' },
  { id: 'arcano', nome: 'Arcano' },
  { id: 'taverna', nome: 'Taverna' },
]

const CHAVE = 'tema'

export const temaAtual = () => {
  const salvo = localStorage.getItem(CHAVE)
  return TEMAS.some((t) => t.id === salvo) ? salvo! : TEMAS[0].id
}

export function aplicarTema(id: string) {
  localStorage.setItem(CHAVE, id)
  document.documentElement.dataset.theme = id
}
