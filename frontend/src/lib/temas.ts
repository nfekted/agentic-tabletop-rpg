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

// Letra "de caneta"; as fontes de cada uma estão em themes/letra.css.
export const LETRAS = [
  { id: 'patrick', nome: 'Patrick Hand' },
  { id: 'kalam', nome: 'Kalam' },
  { id: 'alegreya', nome: 'Alegreya Sans' },
]

export const letraAtual = () => {
  const salvo = localStorage.getItem('letra')
  return LETRAS.some((l) => l.id === salvo) ? salvo! : LETRAS[0].id
}

export function aplicarLetra(id: string) {
  localStorage.setItem('letra', id)
  document.documentElement.dataset.letra = id
}
