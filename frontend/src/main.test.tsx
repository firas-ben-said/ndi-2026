import { act, within } from '@testing-library/preact'
import { expect, it, vi } from 'vitest'
import { serveApi } from './test/fixtures'

const mountedRoots = vi.hoisted((): { unmount: () => void }[] => [])

vi.mock('react-dom/client', async (importOriginal) => {
  const original = await importOriginal<typeof import('react-dom/client')>()
  return {
    ...original,
    createRoot(...args: Parameters<typeof original.createRoot>) {
      const root = original.createRoot(...args)
      mountedRoots.push(root)
      return root
    },
  }
})

it('boots Accueil in the real application root', async () => {
  const parent = document.createElement('div')
  parent.id = 'root'
  document.body.append(parent)
  const previousHash = location.hash
  location.hash = ''
  serveApi()
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })

  try {
    await act(async () => { await import('./main') })
    const app = within(parent)
    expect(await app.findByRole('heading', { level: 1, name: 'Seul dans le Namib Jamais seul' })).toBeTruthy()
    expect(app.getByRole('navigation', { name: 'Navigation principale' })).toBeTruthy()
  } finally {
    await act(async () => { mountedRoots.splice(0).forEach((root) => root.unmount()) })
    parent.remove()
    location.hash = previousHash
    vi.unstubAllGlobals()
  }
})
