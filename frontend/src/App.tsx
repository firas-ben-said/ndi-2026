import { lazy, Suspense, useEffect, useState, type MouseEvent } from 'react'
import './App.css'
import { AlertBanner } from './components/AlertBanner'
import { McpProposals } from './components/McpProposals'
import { takeHandoff } from './portale/handoff'
import { Assistant } from './pages/Assistant'
import { Detective } from './pages/Detective'
import { HQ } from './pages/HQ'
import { Logs } from './pages/Logs'
import { Incident } from './pages/Incident'

const MapCockpit = lazy(() => import('./namib/Cockpit').then(({ Cockpit }) => ({ default: Cockpit })))
const Portale = lazy(() => import('./portale/Portale').then(({ Portale }) => ({ default: Portale })))
const BodyHealth = lazy(() => import('./bodyhealth/BodyHealth').then(({ BodyHealth }) => ({ default: BodyHealth })))
const Escape = lazy(() => import('./escape/Escape').then(({ Escape }) => ({ default: Escape })))
const PinguGame = lazy(() => import('./game/Game').then(({ Game }) => ({ default: Game })))

// Minimal hash router: no dependency, works with the SPA fallback of the backend.
const ROUTES = {
  accueil: { label: 'Accueil', page: Portale },
  map: { label: 'Carte', page: MapCockpit },
  detective: { label: 'Data Detective', page: Detective },
  bodyhealth: { label: 'bodyHealth', page: BodyHealth },
  hq: { label: 'QG', page: HQ },
  escape: { label: 'Cyber Escape Challenge', page: Escape },
  ia: { label: 'IA', page: Assistant },
  'admin/logs': { label: 'Logs', page: Logs },
  incidents: { label: 'Incidents', page: Incident },
  game: { label: 'Pingu', page: PinguGame },
} as const
type Route = keyof typeof ROUTES

type RouteState = { route: Route; incidentId?: string; incidentError?: string; fieldView?: 'explorer' | 'checklist'; missionAudit?: boolean }

function useRoute(): RouteState {
  const read = (): RouteState => {
    const r = location.hash.replace(/^#\/?/, '')
    if (r === 'map/sante') return { route: 'map', fieldView: 'explorer' }
    if (r === 'checklist') return { route: 'map', fieldView: 'checklist' }
    if (r === 'vigilance' || r === 'home') return { route: 'map' }
    if (r === 'detective/sesriem') return { route: 'detective', missionAudit: true }
    const segments = r.split('/')
    if (segments[0] === 'incidents') {
      const rawId = segments.length === 1 ? '' : segments[1]
      if (segments.length > 2) return { route: 'incidents', incidentError: 'The incident link has extra path segments.' }
      if (!rawId) return { route: 'incidents', incidentId: 'inc-001' }
      let decodedId: string
      try {
        decodedId = decodeURIComponent(rawId)
      } catch {
        return { route: 'incidents', incidentError: 'The incident link is malformed.' }
      }
      if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,39}$/.test(decodedId)) {
        return { route: 'incidents', incidentError: 'The incident ID in this link is invalid.' }
      }
      return { route: 'incidents', incidentId: decodedId }
    }
    return { route: Object.hasOwn(ROUTES, r) ? (r as Route) : 'accueil' }
  }
  const [route, setRoute] = useState<RouteState>(read)
  useEffect(() => {
    const on = (event: HashChangeEvent) => {
      const next = read()
      setRoute(next)
      const previousMap = /#\/?(?:map(?:\/sante)?)$/.test(event.oldURL)
      if (!previousMap || next.route !== 'map') document.documentElement.scrollTop = 0
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

// Rendered only on the first page after the landing: the white of the portal fading out.
function PortalOut() {
  const [on] = useState(takeHandoff)
  return on ? <div className="portal-out" aria-hidden="true" /> : null
}

const PRIMARY_ROUTES = ['accueil', 'map', 'hq'] as const
const MORE_ROUTES = ['bodyhealth', 'escape', 'game', 'detective', 'ia'] as const

function PageNavigation({ active }: { active: Route }) {
  const pinguExit = active === 'game' ? '' : undefined
  const links = (routes: readonly Route[]) => routes.map((name) => (
    <a key={name} href={`#/${name}`} aria-current={active === name ? 'page' : undefined}
      data-pingu-exit={pinguExit}>{ROUTES[name].label}</a>
  ))

  return (
    <header className={`topbar${active === 'game' ? ' topbar-game' : ''}`}>
      <div className="topbar-inner">
        <span className="brand"><span className="brand-dot" aria-hidden="true" />NAMIB</span>
        <nav aria-label="Navigation principale">
          {links(PRIMARY_ROUTES)}
          <details className="topbar-tools" key={active} onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('a')) event.currentTarget.open = false
          }}>
            <summary>Plus</summary>
            <div>{links(MORE_ROUTES)}</div>
          </details>
        </nav>
      </div>
    </header>
  )
}

function skipToContent(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault()
  document.getElementById('main')?.focus()
}

function RoutePage({ route }: { route: RouteState }) {
  if (route.route === 'accueil') {
    // The Portale intro: full screen, GSAP and its photos load only here.
    return (
      <Suspense fallback={<main aria-busy="true" />}>
        <Portale />
      </Suspense>
    )
  }
  if (route.route === 'map') {
    return (
      <Suspense fallback={<main aria-busy="true">Chargement de la carte…</main>}>
        <PortalOut />
        <div key={route.route} className="enter">
          <MapCockpit backToCockpit healthView={route.fieldView === 'explorer'} checklistView={route.fieldView === 'checklist'} />
        </div>
      </Suspense>
    )
  }
  if (route.route === 'bodyhealth') {
    // Full-screen like the map: bodyHealth brings its own header.
    return (
      <Suspense fallback={<main aria-busy="true">Chargement de bodyHealth…</main>}>
        <PortalOut />
        <div key={route.route} className="enter">
          <BodyHealth />
        </div>
      </Suspense>
    )
  }

  if (route.route === 'game') {
    // Full-screen: the game turns this route's own page into the level. No .enter motion:
    // the engine measures the page when it starts, so it must not be mid-animation.
    return (
      <Suspense fallback={<main aria-busy="true">Chargement du jeu…</main>}>
        <PortalOut />
        <PinguGame />
      </Suspense>
    )
  }

  if (route.route === 'incidents') {
    return (
      <>
        <a className="skip" href="#main" onClick={skipToContent}>Aller au contenu</a>
        <PortalOut />
        <AlertBanner />
        <McpProposals variant="banner" />
        <main id="main" tabIndex={-1} key={route.route} className="enter">
          <Incident key={route.incidentId ?? route.incidentError} incidentId={route.incidentId} routeError={route.incidentError} />
        </main>
      </>
    )
  }

  const Page = ROUTES[route.route].page
  return (
    <>
      <a className="skip" href="#main" onClick={skipToContent}>
        Aller au contenu
      </a>
      <PortalOut />
      {route.route !== 'hq' && !route.missionAudit && <AlertBanner />}
      {route.route !== 'ia' && <McpProposals variant="banner" />}
      <main id="main" tabIndex={-1} key={route.route} className="enter">
        <Suspense fallback={<p aria-busy="true">Chargement…</p>}>
          <Page />
        </Suspense>
      </main>
    </>
  )
}

export default function App() {
  const route = useRoute()
  return (
    <>
      <PageNavigation active={route.route} />
      <RoutePage route={route} />
    </>
  )
}
