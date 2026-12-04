import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { Game as PinguEngine } from './game/vendor/game'
import { hydrationWarning, incidentView, serveApi } from './test/fixtures'
import { mockFetch } from './test/fetch'

// The optional intro needs what jsdom lacks; its photos are not fetched here.
vi.mock('./portale/loadImages', () => ({ loadImages: async () => [null, null] }))
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never
window.ResizeObserver ??= class {
  observe() {}
  disconnect() {}
} as never
window.scrollTo = () => {}
const navigation = () => within(screen.getByRole('navigation', { name: 'Navigation principale' }))
const openMore = () => {
  const menu = navigation().getByText('Plus').parentElement as HTMLDetailsElement
  menu.open = true
  return menu
}

vi.mock('./namib/MissionMap', () => ({ MissionMap: () => <div aria-label="Interactive expedition map" /> }))

beforeEach(() => {
  serveApi()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  location.hash = ''
})

describe('<App />', () => {
  it('opens the Portale intro with a direct link to the cockpit', async () => {
    location.hash = '#/accueil'
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Seul dans le Namib Jamais seul' })).toBeTruthy()
    expect(screen.getAllByRole('link', { name: /Entrer dans le cockpit/ })[0].getAttribute('href')).toBe('#/map')
    await act(async () => {
      location.hash = '#/map'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Sesriem Canyon' })).toBeTruthy()
    expect(navigation().getByRole('link', { name: 'Accueil' }).getAttribute('href')).toBe('#/accueil')
  })

  it('fades the portal white away on the first page after the landing only', async () => {
    const { markHandoff } = await import('./portale/handoff')
    markHandoff()
    location.hash = '#/map'
    const { container, unmount } = render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Sesriem Canyon' })).toBeTruthy()
    expect(container.querySelector('.portal-out')).toBeTruthy()
    expect(container.querySelector('.enter main')).toBeTruthy()
    unmount()
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Sesriem Canyon' })).toBeTruthy()
    expect(document.querySelector('.portal-out')).toBeNull()
  })

  it.each(['', '#/'])('opens Accueil by default for hash %s', async (hash) => {
    location.hash = hash
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Seul dans le Namib Jamais seul' })).toBeTruthy()
    expect(navigation().getByRole('link', { name: 'Accueil' }).getAttribute('aria-current')).toBe('page')
    expect(navigation().getByRole('link', { name: 'Carte' }).getAttribute('href')).toBe('#/map')
  })

  it('opens the expedition map from the old cockpit URL', async () => {
    location.hash = '#/home'
    render(<App />)
    await act(async () => {
      location.hash = '#/map'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Sesriem Canyon' })).toBeTruthy()
    expect(navigation().getByRole('link', { name: 'Accueil' }).getAttribute('href')).toBe('#/accueil')
  })

  it('opens Cyber Escape Challenge from the map and returns from the shared challenge navigation', async () => {
    location.hash = '#/home'
    render(<App />)
    openMore()
    const challenge = navigation().getByRole('link', { name: 'Cyber Escape Challenge' })
    await act(async () => {
      location.hash = challenge.getAttribute('href')!
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Cyber Escape Challenge' })).toBeTruthy()
    const skip = screen.getByRole('link', { name: 'Aller au contenu' })
    expect(fireEvent.click(skip)).toBe(false)
    expect(document.activeElement).toBe(screen.getByRole('main'))
    expect(location.hash).toBe('#/escape')
    fireEvent.click(screen.getByRole('button', { name: /Ouvrir la console/ }))
    expect(screen.getByRole('dialog', { name: /Cyber Escape Challenge/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Fermer la console/ }))
    expect(screen.queryByRole('dialog')).toBeNull()
    const cockpit = navigation().getByRole('link', { name: 'Carte' })
    await act(async () => {
      location.hash = cockpit.getAttribute('href')!
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Sesriem Canyon' })).toBeTruthy()
  })

  it('opens Data Detective from the expedition map menu', async () => {
    location.hash = '#/map'
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Sesriem Canyon' })).toBeTruthy()
    openMore()
    const detective = navigation().getByRole('link', { name: 'Data Detective' })
    expect(detective.getAttribute('href')).toBe('#/detective')
    await act(async () => {
      location.hash = detective.getAttribute('href')!
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(await screen.findByRole('heading', { name: 'Data Detective' })).toBeTruthy()
  })

  it('keeps the Sesriem audit focused on the shared run', async () => {
    const requests = serveApi({ 'GET /api/alerts': () => ({ body: [] }) })
    location.hash = '#/detective/sesriem'
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Data Detective' })).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'Scanner : Radio satellite' })).toBeTruthy()
    expect(requests.mock.calls.some(([path]) => String(path).startsWith('/api/alerts'))).toBe(false)
  })

  it.each([
    ['#/checklist', 'Check-list'],
    ['#/vigilance', 'Sesriem Canyon'],
    ['#/home', 'Sesriem Canyon'],
    ['#/bodyhealth', 'bodyHealth'],
    ['#/hq', 'QG Star Command'],
    ['#/escape', 'Cyber Escape Challenge'],
    ['#/ia', 'AI Link'],
    ['#/admin/logs', "Journal d'erreurs"],
    ['#/accueil', 'Seul dans le Namib Jamais seul'],
  ])('routes %s', async (hash, heading) => {
    location.hash = hash
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeTruthy()
    expect(navigation().getByRole('link', { name: 'Accueil' }).getAttribute('href')).toBe('#/accueil')
    expect(navigation().getByRole('link', { name: 'Carte' }).getAttribute('href')).toBe('#/map')
    openMore()
    expect(navigation().getByRole('link', { name: 'Pingu' }).getAttribute('href')).toBe('#/game')
  })

  it.each([
    ['Carte', 'Sesriem Canyon'],
    ['Cyber Escape Challenge', 'Cyber Escape Challenge'],
  ])('leaves an active Pingu run through %s', async (label, heading) => {
    location.hash = '#/game'
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Le pingouin prend la page !' })).toBeTruthy()
    // jsdom has no canvas renderer. Keep the game input and navigation guard active.
    vi.spyOn(PinguEngine.prototype, 'render').mockImplementation(() => {})
    fireEvent.click(await screen.findByRole('button', { name: 'Start descending' }))
    const menu = openMore()
    const link = navigation().getByRole('link', { name: label })
    expect(fireEvent.click(link)).toBe(true)
    if (label === 'Cyber Escape Challenge') expect(menu.open).toBe(false)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeTruthy()
    expect(document.querySelector('.pingu-root')).toBeNull()
  })

  it('falls back to Accueil for unknown routes and follows hash changes', async () => {
    location.hash = '#/nope'
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Seul dans le Namib Jamais seul' })).toBeTruthy()
    await act(async () => {
      location.hash = '#/checklist'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Check-list' })).toBeTruthy()
  })

  it('keeps the shared QG journal usable while an unrelated cockpit alert exists', async () => {
    let hqAcknowledged = false
    let firstAck = true
    const request = mockFetch((url) => {
      if (url.endsWith('/ack-hq')) {
        if (firstAck) {
          firstAck = false
          return { status: 503 }
        }
        hqAcknowledged = true
        return { body: hydrationWarning }
      }
      if (url === '/api/mission') return { body: {
        run_id: 'sesriem-run', status: 'running',
        devices: { wearable: { reading: {
          position: hydrationWarning.position, observed_at: hydrationWarning.observed_at, reading: { hydration_pct: 55 },
        } } },
        events: [{ ...hydrationWarning, hq_acknowledged_at: hqAcknowledged ? hydrationWarning.received_at : null }],
      } }
      if (url.startsWith('/api/alerts')) return { body: [{ id: 1, severity: 'critical', message: 'Alerte de l’ancien cockpit' }] }
      return { status: 404 }
    })
    location.hash = '#/hq'
    render(<App />)
    expect(await screen.findByText('Position de la source -24.50105, 15.78797 · 55 %')).toBeTruthy()
    expect(screen.getByText('Hydratation simulée').nextElementSibling?.textContent).toBe('55 %')
    const event = screen.getByText(hydrationWarning.id).closest('li')
    expect(event?.dataset.severity).toBe('warning')
    expect(event?.dataset.acknowledged).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'Accuser réception' }))
    expect(await screen.findByText(/Accusé de réception indisponible/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Accuser réception' }))
    expect(await screen.findByText(/Accusé par le QG/)).toBeTruthy()
    expect(event?.dataset.acknowledged).toBe('true')
    expect(request.mock.calls.some(([url]) => String(url).startsWith('/api/alerts'))).toBe(false)
  })

  it('passes incident IDs, shows malformed links, and handles unknown incidents', async () => {
    mockFetch((url) => {
      if (String(url) === '/api/incidents/inc-404') return { status: 404, body: { detail: 'not found' } }
      if (String(url).startsWith('/api/mcp/activity')) return { body: { events: [], total_calls: 0, refusals: 0, injections_neutralised: 0, by_tool: {}, by_outcome: {}, seal_head: '' } }
      if (String(url) === '/api/incidents/inc-001') return { body: incidentView }
      return { status: 404, body: { detail: 'not found' } }
    })
    location.hash = '#/incidents/inc-001'
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Incident inc-001' })).toBeTruthy()

    await act(async () => {
      location.hash = '#/incidents/%E0%A4%A'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect((await screen.findByRole('alert')).textContent).toContain('malformed')

    await act(async () => {
      location.hash = '#/incidents/inc-404'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect((await screen.findByRole('alert')).textContent).toContain('not found')
  })
})
