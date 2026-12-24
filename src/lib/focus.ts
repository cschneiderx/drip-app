/**
 * Chame antes de tirar um item da lista: passa o foco para o mesmo botão do vizinho.
 * Sem isso, o foco some junto com o item e o teclado volta ao começo da página.
 */
export function focusNeighbor(button: HTMLElement) {
  const action = button.getAttribute('aria-label')?.split(' ')[0]
  const item = button.parentElement
  const neighbor = item?.nextElementSibling ?? item?.previousElementSibling
  const target =
    neighbor?.querySelector<HTMLElement>(`button[aria-label^="${action}"]`) ??
    (neighbor instanceof HTMLButtonElement ? neighbor : document.querySelector('main'))
  target?.focus()
}
