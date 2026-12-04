import { useEffect, useMemo, useRef, useState } from 'react'
import { api, type IncidentView, type MissionEvent, type MissionView } from '../api'
import { alarm } from '../components/alarm'
import { Checklist } from '../pages/Checklist'
import { usePoll } from '../usePoll'
import { FieldGuide } from './FieldGuide'
import type { GuideId } from './fieldGuideData'
import { Icon } from './Icon'
import { MissionMap } from './MissionMap'
import { MissionCriticalAlert } from './MissionCriticalAlert'
import { MissionHealthPanel } from './MissionHealthPanel'
import { ExpeditionJournal } from './ExpeditionJournal'
import { FieldConditions } from './FieldConditions'
import { useDeviceGps } from './useDeviceGps'
import { actorPositions, destinations, makeTrack, observation, routeProgress, routes, timing, type ActorId, type Coordinate, type Destination, type RouteId } from './mission'
import { missionEventTitle } from './missionEvents'
import { planCustomTrack, planDestination } from './routePlanner'
import { distanceMeters, roverMoving, roverPosition, scanCoverage, scanOrder, waypointOrder, type RoverOrder } from './roverMotion'
import { hazardLabels, scoutHazards, wildlifePhotos, type ScoutHazardId } from './scoutHazards'
import './cockpit.css'

const checklist = [
  { title: 'Water supply', icon: 'drop' },
  { title: 'Radio check', icon: 'radio' },
  { title: 'Route saved', icon: 'route' },
] as const

const robots = [
  { id: 'CH2019', name: 'Camera scout', battery: 74 },
  { id: 'QrX16', name: 'Support rover', battery: 86 },
] as const

type Panel = 'mission' | 'incident' | 'preview' | 'hazards' | 'conditions' | 'checklist' | 'journal' | ActorId
type RoverId = Exclude<ActorId, 'explorer'>
type RoverDraft = { kind: 'waypoint'; target?: Coordinate } | { kind: 'patrol' }
type Replay = {
  elapsed: number
  playing: boolean
  reported: boolean
  panel: Panel
}

const initialReplay: Replay = { elapsed: 0, playing: false, reported: false, panel: 'mission' }
const otherSectors: { name: string; point: Coordinate }[] = [
  { name: 'Dunes de Sossusvlei', point: [-24.7444, 15.2928] },
  { name: 'Montagnes du Naukluft', point: [-24.1825, 16.2716] },
]
const routeLabels = { fastest: 'Le plus rapide', 'lower-exposure': 'Moins exposé', 'off-track': 'Hors piste simulé' }

function showOnPhone(id: 'namib-expedition-map' | 'namib-controls') {
  if (window.matchMedia?.('(max-width: 700px)').matches) {
    document.getElementById(id)?.scrollIntoView?.({ block: id === 'namib-controls' ? 'start' : 'nearest' })
  }
}

export function Cockpit({ backToCockpit = false, healthView = false, checklistView = false }: { backToCockpit?: boolean; healthView?: boolean; checklistView?: boolean }) {
  const gps = useDeviceGps()
  const [focusPoint, setFocusPoint] = useState<{ point: Coordinate; zoom?: number }>()
  const [destination, setDestination] = useState<Destination>('canyon')
  const [route, setRoute] = useState<RouteId>('access-road')
  const [planned, setPlanned] = useState<ReturnType<typeof planDestination>>(null)
  const [option, setOption] = useState(0)
  const [picking, setPicking] = useState(false)
  const [draftPoints, setDraftPoints] = useState<Coordinate[] | null>(null)
  const [freeExploration, setFreeExploration] = useState(false)
  const [pickError, setPickError] = useState(false)
  const [roverDraft, setRoverDraft] = useState<RoverDraft | null>(null)
  const [patrolRadius, setPatrolRadius] = useState(100)
  const [orders, setOrders] = useState<Partial<Record<RoverId, RoverOrder>>>({})
  const [automaticScout, setAutomaticScout] = useState(false)
  const [dismissedHazards, setDismissedHazards] = useState(() => (sessionStorage.getItem('namib-dismissed-hazards') ?? '').split(','))
  const { data: hardware } = usePoll(api.robotTelemetry, 5000)
  const heardHazards = useRef((sessionStorage.getItem('namib-heard-hazards') ?? '').split(','))
  const [discovered, setDiscovered] = useState<ScoutHazardId[]>(() => {
    const saved = (sessionStorage.getItem('namib-scout-findings') ?? '').split(',')
    return scoutHazards.filter(({ id }) => saved.includes(id)).map(({ id }) => id)
  })
  const [now, setNow] = useState(Date.now)
  const [checked, setChecked] = useState([false, false, false])
  const [guide, setGuide] = useState<GuideId | 'index' | MissionEvent | null>(null)
  const [sheetExpanded, setSheetOpen] = useState(false)
  const sheetOpen = healthView || checklistView || sheetExpanded
  const [view, setView] = useState<'field' | 'base'>('field')
  const [replay, setReplay] = useState(initialReplay)
  const [rerouted, setRerouted] = useState(false)
  const [walkedBeforeReroute, setWalkedBeforeReroute] = useState<Coordinate[]>([])
  const [incidentView, setIncidentView] = useState<IncidentView | null>(null)
  const [incidentLoadError, setIncidentLoadError] = useState(false)
  const [sharedRunId, setSharedRunId] = useState(() => sessionStorage.getItem('namib-mission-run'))
  const [operationError, setOperationError] = useState(false)
  const [sharedBusy, setSharedBusy] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(() => sessionStorage.getItem('namib-mission-sound') === 'on')
  const soundedEvent = useRef<string | null>(sessionStorage.getItem('namib-mission-sounded'))
  const { data: observedMission, error: missionError, refresh: refreshMission } = usePoll(api.mission, 1000)
  const demo = observedMission && observedMission.run_id === sharedRunId ? observedMission : null
  const demoTrack = useMemo(() => demo ? makeTrack(demo.track) : null, [demo?.run_id]) // eslint-disable-line react-hooks/exhaustive-deps
  const panel = healthView ? 'explorer' : checklistView ? 'checklist' : replay.panel
  const elapsed = demo ? demo.elapsed_seconds / demo.duration_seconds * timing.arrival : replay.elapsed
  const playing = demo ? demo.status === 'running' : replay.playing
  const reported = demo ? demo.events.some((event) => event.kind === 'wildlife') : replay.reported
  const hydrationEvent = demo?.events.find((event) => event.kind === 'hydration' || event.kind === 'hydration_recovered')
  const warning = hydrationEvent?.kind === 'hydration' && !hydrationEvent.acknowledged_at ? hydrationEvent : null
  const completed = checked.filter(Boolean).length
  const arrived = elapsed === timing.arrival
  const started = elapsed > 0 || playing || rerouted
  const progress = Math.round(elapsed / timing.arrival * 100)
  const selectedPlan = planned?.options[option]
  const alternateTrack = started ? undefined : planned?.options[1 - option]?.track
  const missionTrack = demoTrack ?? selectedPlan?.track ?? route
  const actorTrails = demo?.trails
    ? { explorer: demo.trails.wearable, CH2019: demo.trails.CH2019, QrX16: demo.trails.QrX16 }
    : !demo && walkedBeforeReroute.length
      ? { explorer: [[...walkedBeforeReroute, ...routeProgress(missionTrack, elapsed).traveled.slice(1)]] }
      : undefined
  const currentRouteLabel = selectedPlan?.profile === 'off-track' && selectedPlan.track.points.length > 2
    ? 'Parcours personnalisé' : selectedPlan && routeLabels[selectedPlan.profile]
  const routeName = demo ? routes['access-road'].name : currentRouteLabel ?? routes[route].name
  const destinationName = demo ? destinations.canyon.name : planned ? 'Point sur la carte' : destinations[destination].name
  const positions = actorPositions(missionTrack, elapsed, reported)
  const selectedRobot = robots.find((robot) => robot.id === panel)
  const selectedDevice = selectedRobot ? demo?.devices[selectedRobot.id] : undefined
  const attachedRobot = !demo && selectedRobot ? hardware?.devices?.[selectedRobot.id] : undefined
  const selectedReading = selectedRobot ? readRobot(selectedRobot.id) : undefined
  const environment = attachedRobot?.packet.environment
  const fieldReadings = [
    { label: 'Air', value: environment?.air_temp_c, unit: '°C' },
    { label: 'Humidité', value: environment?.humidity_pct, unit: '%' },
    { label: 'Vent', value: environment?.wind_kmh, unit: 'km/h' },
    { label: 'Visibilité', value: environment?.visibility_m, unit: 'm' },
  ]
  const latestReceipt = hardware?.observations?.[0]
  const remoteObservation = latestReceipt?.packet.observation
  const receiptKey = latestReceipt && `${latestReceipt.robot}:${latestReceipt.packet.sequence}:${latestReceipt.packet.observed_at}`
  const newReceipt = remoteObservation && receiptKey && !dismissedHazards.includes(receiptKey) ? latestReceipt : undefined
  const newestScout = scoutHazards.find(({ id }) => id === discovered.at(-1))
  const hazardKey = newReceipt ? receiptKey : newestScout?.id
  const hazardTitle = newReceipt && remoteObservation ? hazardLabels[remoteObservation.kind] : newestScout?.title
  const hazardNotice = hazardKey && hazardTitle && !dismissedHazards.includes(hazardKey)
  function readRobot(id: RoverId) {
    return demo ? demo.devices[id]?.reading.reading : hardware?.devices?.[id]?.packet.reading
  }

  function batteryFor(robot: typeof robots[number]) {
    return readRobot(robot.id)?.battery_pct ?? robot.battery - (started ? 1 : 0)
  }

  const staleAgeSeconds: Partial<Record<ActorId, number>> = {}
  if (demo?.devices.wearable?.stale) staleAgeSeconds.explorer = demo.devices.wearable.age_seconds
  const activeOrder = selectedRobot ? orders[selectedRobot.id] : undefined
  const anyRoverMoving = Object.values(orders).some((order) => roverMoving(order, now))
  for (const { id } of robots) {
    const order = orders[id]
    if (order) positions[id] = roverPosition(order, positions.explorer, now)
    const device = demo?.devices[id]
    if (device) positions[id] = device.reading.position
    const attached = !demo && hardware?.devices?.[id]
    if (attached) {
      positions[id] = attached.packet.position
      const age = Math.floor((Date.parse(hardware.server_time) - Date.parse(attached.packet.observed_at)) / 1000)
      if (age > hardware.freshness_seconds) staleAgeSeconds[id] = age
    }
    if (device?.stale) staleAgeSeconds[id] = device.age_seconds
  }
  if (demo?.devices.wearable) positions.explorer = demo.devices.wearable.reading.position
  const customOrigin = started ? positions.explorer : undefined
  const draftPlan = draftPoints ? planCustomTrack(draftPoints, customOrigin) : null
  const comparisonTrack = draftPoints ? draftPlan?.options[0].track : alternateTrack
  const offTrackDescription = selectedPlan && selectedPlan.track.points.length > 2
    ? 'Tracé simulé entre vos points. Terrain et dangers non évalués.'
    : 'Trajet direct simulé. Terrain et dangers non évalués.'
  const explorerPosition = useRef(positions.explorer)
  const [explorerLat, explorerLng] = positions.explorer
  const scoutOrder = orders.CH2019
  const scan = !demo && scoutOrder?.kind === 'scan' ? scanCoverage(scoutOrder, now) : null
  const roverTarget = roverDraft?.kind === 'waypoint' ? roverDraft.target : activeOrder?.kind === 'waypoint' ? activeOrder.target : undefined
  const radius = roverDraft?.kind === 'patrol' ? patrolRadius : activeOrder?.kind === 'patrol' ? activeOrder.radius : undefined
  const picker = demo || attachedRobot || view !== 'field' ? null
    : selectedRobot && roverDraft?.kind === 'waypoint' && !roverDraft.target ? 'rover'
    : picking && panel === 'mission' ? (draftPoints ? 'draw' : freeExploration ? 'free' : 'track') : null

  useEffect(() => {
    explorerPosition.current = [explorerLat, explorerLng]
  }, [explorerLat, explorerLng])

  useEffect(() => {
    if (healthView || checklistView) showOnPhone('namib-controls')
  }, [healthView, checklistView])

  useEffect(() => {
    if (!soundEnabled || !warning || soundedEvent.current === warning.id) return
    soundedEvent.current = warning.id
    sessionStorage.setItem('namib-mission-sounded', warning.id)
    alarm(warning.severity ?? 'warning')
  }, [soundEnabled, warning])

  useEffect(() => {
    sessionStorage.setItem('namib-scout-findings', discovered.join(','))
  }, [discovered])
  useEffect(() => {
    sessionStorage.setItem('namib-dismissed-hazards', dismissedHazards.slice(-48).join(','))
  }, [dismissedHazards])

  useEffect(() => {
    if (!soundEnabled || !hazardNotice || !hazardKey || heardHazards.current.includes(hazardKey)) return
    heardHazards.current = [...heardHazards.current, hazardKey].slice(-48)
    sessionStorage.setItem('namib-heard-hazards', heardHazards.current.join(','))
    alarm('warning')
  }, [soundEnabled, hazardNotice, hazardKey])

  useEffect(() => {
    if (!reported) return
    let active = true
    api.incident(observation.id).then((view) => {
      if (active) {
        setIncidentView(view)
        setIncidentLoadError(false)
      }
    }).catch(() => {
      if (active) {
        setIncidentView(null)
        setIncidentLoadError(true)
      }
    })
    return () => { active = false }
  }, [reported])

  useEffect(() => {
    if (demo || !anyRoverMoving) return
    const timer = window.setInterval(() => {
      const time = Date.now()
      setNow(time)
      if (!scoutOrder || scoutOrder.kind === 'stopped') return
      const scout = roverPosition(scoutOrder, explorerPosition.current, time)
      if (scoutOrder.kind === 'scan' && distanceMeters(scout, observation.position) <= 180) {
        setReplay((state) => state.reported ? state : {
          ...state, playing: false, reported: true, panel: state.playing ? 'incident' : state.panel,
        })
      }
      const nearby = scoutHazards.filter((hazard) => distanceMeters(scout, hazard.position) <= 180)
      if (!nearby.length) return
      setDiscovered((previous) => {
        const additions = nearby.filter((hazard) => !previous.includes(hazard.id))
        return additions.length ? [...previous, ...additions.map(({ id }) => id)] : previous
      })
    }, timing.tick)
    return () => window.clearInterval(timer)
  }, [demo?.run_id, anyRoverMoving, scoutOrder]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (demo || !playing) return
    const timer = window.setInterval(() => setReplay((state) => {
      if (!state.playing) return state
      const next = Math.min(state.elapsed + timing.tick, timing.arrival)
      if (!state.reported && !orders.CH2019 && missionTrack === 'access-road' && next >= timing.observation) {
        return { elapsed: timing.observation, playing: false, reported: true, panel: 'incident' }
      }
      return { ...state, elapsed: next, playing: next < timing.arrival }
    }), timing.tick)
    return () => window.clearInterval(timer)
  }, [demo, playing, missionTrack, orders.CH2019])

  async function changeDemo(action: () => Promise<MissionView | null>, enabled: boolean) {
    setSharedBusy(true)
    setOperationError(false)
    try {
      const result = await action()
      const runId = enabled ? result?.run_id ?? null : null
      setSharedRunId(runId)
      if (runId) {
        sessionStorage.setItem('namib-mission-run', runId)
        if (runId !== sharedRunId && result?.track[0]) setFocusPoint({ point: result.track[0], zoom: 13 })
      } else {
        sessionStorage.removeItem('namib-mission-run')
      }
      openPanel('mission')
      await refreshMission()
    } catch {
      setOperationError(true)
    } finally {
      setSharedBusy(false)
    }
  }

  async function acknowledgeWarning(id: string) {
    try {
      await api.acknowledgeMissionEvent(id)
      await refreshMission()
    } catch {
      setOperationError(true)
    }
  }

  function toggleSound() {
    if (!soundEnabled) alarm('info')
    sessionStorage.setItem('namib-mission-sound', soundEnabled ? 'off' : 'on')
    setSoundEnabled(!soundEnabled)
  }

  function openPanel(next: Panel) {
    setSheetOpen(true)
    setRoverDraft(null)
    if (next !== 'mission') {
      setPicking(false)
      setDraftPoints(null)
    }
    const openHealthRoute = backToCockpit && demo && next === 'explorer'
    setReplay((state) => ({ ...state, panel: openHealthRoute ? 'mission' : next }))
    if (openHealthRoute) location.hash = '#/map/sante'
    else if (healthView || checklistView) location.hash = '#/map'
  }

  function collapseSheet() {
    setSheetOpen(false)
    if (healthView || checklistView) location.hash = '#/map'
  }

  function openFieldDetails(next: Panel) {
    openPanel(next)
    showOnPhone('namib-controls')
  }

  function locate(point: Coordinate, zoom?: number) {
    setFocusPoint({ point, zoom })
    collapseSheet()
    showOnPhone('namib-expedition-map')
  }

  function selectDestination(next: Destination) {
    setDestination(next)
    setPlanned(null)
    setPicking(false)
    setDraftPoints(null)
    setPickError(false)
    setRoute(destinations[next].routes[0])
    setChecked((current) => [current[0], current[1], false])
  }

  function changeRoute(next: RouteId) {
    setRoute(next)
    setChecked((current) => [current[0], current[1], false])
  }

  function playOrPause() {
    if (!started && automaticScout) scanAhead()
    setReplay((state) => ({ ...state, playing: !state.playing }))
  }

  function resetMission() {
    setReplay(initialReplay)
    setRerouted(false)
    setWalkedBeforeReroute([])
    setPlanned(null)
    setPicking(false)
    setDraftPoints(null)
    setChecked([false, false, false])
    setOrders({})
    setAutomaticScout(false)
    setDiscovered([])
    setDismissedHazards([])
    heardHazards.current = heardHazards.current.filter((key) => key.includes(':'))
    sessionStorage.setItem('namib-heard-hazards', heardHazards.current.join(','))
  }

  function toggleDestinationPicker() {
    setDraftPoints(null)
    setPicking(!picking)
    setPickError(false)
    if (!picking) showOnPhone('namib-expedition-map')
  }

  function beginTrack() {
    setReplay((state) => ({ ...state, playing: false }))
    setDraftPoints([])
    setPicking(true)
    setPickError(false)
    showOnPhone('namib-expedition-map')
  }

  function selectMapPoint(point: Coordinate, free = freeExploration) {
    if (picker === 'rover') {
      setRoverDraft({ kind: 'waypoint', target: point })
      showOnPhone('namib-controls')
      return
    }
    if (draftPoints) {
      const next = [...draftPoints, point]
      const plan = planCustomTrack(next, customOrigin)
      setPickError(!plan)
      if (plan) setDraftPoints(next)
      return
    }
    const track = planDestination(point, free, customOrigin) ?? planCustomTrack([point], customOrigin)
    setPickError(!track)
    if (track) applyPlannedTrack(track)
  }

  function applyPlannedTrack(result: NonNullable<ReturnType<typeof planDestination>>) {
    setDraftPoints(null)
    setPlanned(result)
    setSheetOpen(true)
    setOption(0)
    setPicking(false)
    if (started) {
      const walked = routeProgress(missionTrack, elapsed).traveled
      setWalkedBeforeReroute((previous) => previous.concat(previous.length ? walked.slice(1) : walked).slice(-120))
      setRerouted(true)
      setReplay((state) => ({ ...state, elapsed: 0 }))
      if (automaticScout) scanAhead(result.options[0].track.points)
    } else {
      setChecked((current) => [current[0], current[1], false])
    }
    showOnPhone('namib-controls')
  }

  function scanAhead(points = routeProgress(missionTrack, elapsed).remaining) {
    const at = Date.now()
    const order = scanOrder(positions.CH2019, points, at)
    if (!order) return
    setNow(at)
    setOrders((current) => ({ ...current, CH2019: order }))
  }

  function dispatchRover(id: RoverId, draft: RoverDraft) {
    const startedAt = Date.now()
    const from = positions[id]
    const order: RoverOrder = draft.kind === 'patrol'
      ? { kind: 'patrol', from, radius: patrolRadius, started: startedAt }
      : draft.target ? waypointOrder(from, draft.target, startedAt) : { kind: 'stopped', position: from }
    setNow(startedAt)
    if (id === 'CH2019') setAutomaticScout(false)
    setOrders((current) => ({ ...current, [id]: order }))
    setRoverDraft(null)
  }

  function applyAlternate() {
    setRoute('gravel-track')
    openPanel('mission')
  }

  const missionLabel = arrived ? 'Arrived' : playing ? 'In progress' : started ? 'Paused' : completed === 3 ? 'Ready' : 'Preparing'
  const sourceLabel = demo || !hardware?.history?.length ? 'Simulation' : 'Capteurs et simulation'
  const observationCount = discovered.length + Number(reported)

  return (
    <div className={backToCockpit ? "namib namib-embedded" : "namib"} lang="en">
      <a className="namib-skip" href="#namib-controls" onClick={(event) => {
        event.preventDefault()
        document.getElementById('namib-controls')?.focus()
      }}>Skip to mission controls</a>
      {backToCockpit ? (
        <div className="namib-source"><span className="namib-sim"><span /> {sourceLabel}</span></div>
      ) : (
        <header className="namib-top">
          <div className="namib-identity">
            <span className="namib-mark"><Icon name="mountain" size={26} /></span><strong>NAMIB</strong>
            <span className="namib-product">Expedition cockpit</span>
          </div>
          <nav className="namib-view-switch" aria-label="Cockpit view">
            <button type="button" aria-pressed={view === 'field'} onClick={() => { setView('field'); openPanel('mission') }}>Field</button>
            <button type="button" aria-pressed={view === 'base'} onClick={() => { setView('base'); openPanel('mission') }}>Base camp</button>
          </nav>
          <span className="namib-sim"><span /> {sourceLabel}</span>
        </header>
      )}
      <main className={`namib-workspace${selectedRobot && sheetOpen ? ' is-robot-sheet' : ''}${panel === 'explorer' && demo?.health ? ' is-health-sheet' : ''}`} id="main">
        <MissionMap route={missionTrack} positions={positions} staleAgeSeconds={staleAgeSeconds} reported={reported} alternateVisible={panel === 'preview'}
          actorTrails={actorTrails}
          elapsed={elapsed} playing={playing || anyRoverMoving} canFollow={view === 'field' && panel !== 'incident' && panel !== 'preview' && !arrived}
          selectedActor={panel === 'explorer' || panel === 'CH2019' || panel === 'QrX16' ? panel : null}
          comparisonTrack={comparisonTrack}
          destinationPin={planned?.position} picker={picker} roverTarget={roverTarget} patrolRadius={radius}
          focusPoint={focusPoint} gpsFix={gps.fix ?? undefined}
          deviceObservations={hardware?.observations}
          discovered={discovered} scoutTrail={scan?.traveled} onHazards={() => openFieldDetails('hazards')}
          onPickDestination={!demo && panel === 'mission' && view === 'field' ? toggleDestinationPicker : undefined}
          onDestination={selectMapPoint} destinationError={pickError}
          drawing={draftPoints ? {
            count: draftPoints.length,
            undo: () => { setDraftPoints((current) => current?.slice(0, -1) ?? null); setPickError(false) },
            confirm: () => { if (draftPlan) applyPlannedTrack(draftPlan) },
            cancel: toggleDestinationPicker,
          } : undefined}
          onActor={openFieldDetails} onObservation={() => openFieldDetails('incident')} onGuide={() => setGuide('index')} />

        <nav className="namib-mobile-deck" aria-label="Navigation de terrain" lang="fr">
          <button type="button" aria-pressed={!sheetOpen || panel === 'mission'} onClick={() => {
            openPanel('mission')
            collapseSheet()
            showOnPhone('namib-expedition-map')
          }}><Icon name="map" size={17} /> Carte</button>
          <button type="button" aria-pressed={sheetOpen && panel === 'explorer'}
            onClick={() => openFieldDetails('explorer')}><Icon name="heart" size={17} /> Santé</button>
          <button type="button" aria-pressed={sheetOpen && !!selectedRobot}
            onClick={() => openFieldDetails(selectedRobot?.id ?? 'CH2019')}><Icon name="radio" size={17} /> Robots</button>
          <details onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('a, button')) event.currentTarget.open = false
          }}>
            <summary>Plus</summary>
            <div className="namib-field-tools">
              <button type="button" onClick={() => openFieldDetails('journal')}>Journal de mission</button>
              <button type="button" onClick={() => openFieldDetails('conditions')}>Météo et GPS</button>
              <button type="button" onClick={() => openFieldDetails('checklist')}>Check-list</button>
              <button type="button" onClick={() => setGuide('index')}>Guide de terrain</button>
              <button type="button" aria-pressed={soundEnabled} onClick={toggleSound}>Alertes sonores</button>
              {demo && <a href="#/detective/sesriem">Audit de la mission</a>}
            </div>
          </details>
        </nav>

        <div className="namib-fleet" aria-label="Robot fleet">
          {robots.map((robot) => {
            const battery = batteryFor(robot)
            const stale = staleAgeSeconds[robot.id] !== undefined
            return (
            <button key={robot.id} type="button" onClick={() => openFieldDetails(robot.id)} aria-pressed={panel === robot.id}
              aria-label={`${robot.id}, ${robot.name}, ${battery} percent battery${stale ? ' · Liaison perdue' : ''}`}>
              <span className={`namib-fleet-art namib-actor--${robot.id}`} aria-hidden="true" />
              <span className="namib-fleet-id"><strong>{robot.id}</strong><small>{robot.name}</small></span>
              <span className="namib-fleet-battery"><Icon name="battery" size={17} /> {battery}%{stale && ' · Liaison perdue'}</span>
            </button>
          )})}
        </div>

        <section className={`namib-panel${panel === 'explorer' && demo?.health ? ' namib-panel--health' : ''}${sheetOpen ? ' is-sheet-open' : ''}`}
          id="namib-controls" tabIndex={-1} aria-label="Mission controls">
          <button className={`namib-sheet-toggle${warning && !sheetOpen ? ' is-warning' : ''}`}
            type="button" lang="fr" aria-expanded={sheetOpen} aria-controls="namib-sheet-details"
            onClick={() => {
              if (sheetOpen) collapseSheet()
              else openPanel('mission')
            }}>
            <span>{warning && !sheetOpen ? 'Hydratation basse' : destinationName}</span>
            <span>{sheetOpen ? 'Réduire' : 'Mission'}</span>
          </button>
          {hazardNotice && <div className="namib-hazard-alert" lang="fr">
            <Icon name="alert" size={18} />
            <p role="status"><strong>{hazardTitle}</strong><span>{newReceipt ? newReceipt.robot + ' · Détection à vérifier' : 'CH2019 · Simulation'}</span></p>
            <button type="button" onClick={() => openFieldDetails('hazards')}>Voir</button>
            <button type="button" aria-label="Acquitter ce signalement" onClick={() => setDismissedHazards((rows) => [...rows, hazardKey])}>OK</button>
          </div>}
          <div className="namib-sheet-details" id="namib-sheet-details">
          {warning && warning.severity !== 'critical' && <div className="namib-mission-warning" lang="fr">
            <p role="alert"><strong>{missionEventTitle(warning)}</strong> · Bracelet · {warning.measurement_pct} %</p>
            <div>
              <button type="button" className="namib-secondary" onClick={() => openFieldDetails('explorer')}>Voir Santé</button>
              <button type="button" className="namib-secondary" onClick={() => setGuide(warning)}>Ouvrir le guide</button>
              <button type="button" className="namib-secondary" onClick={() => void acknowledgeWarning(warning.id)}>Acquitter</button>
            </div>
          </div>}
          {panel !== 'mission' && (
            <button className="namib-back" aria-label="Back to mission" onClick={() => openPanel('mission')} type="button">
              <Icon name="close" size={18} />
            </button>
          )}

          {panel === 'conditions' && <FieldConditions gps={gps} locate={() => {
            if (gps.fix) locate([gps.fix.coords.latitude, gps.fix.coords.longitude], 15)
          }} />}
          {panel === 'journal' && <ExpeditionJournal events={demo?.events ?? []} discovered={discovered} receipts={hardware?.observations ?? []} samples={hardware?.history ?? []} onLocate={locate} />}
          {panel === 'checklist' && <Checklist />}

          {panel === 'mission' && (
            <>
              <div className="namib-panel-heading">
                <span className="namib-panel-icon"><Icon name={view === 'base' ? 'radio' : 'map'} size={18} /></span>
                <span>{view === 'base' ? 'Base camp' : 'Field mission'}</span>
                <span className="namib-state">{missionLabel}</span>
              </div>
              <h1 lang={planned ? 'fr' : undefined}>{destinationName}</h1>
              <p className="namib-location">{selectedPlan?.profile === 'off-track' ? 'Exploration hors des pistes enregistrées' : 'Namib-Naukluft National Park'}</p>
              <button type="button" className="namib-secondary" onClick={() => openFieldDetails('journal')} lang="fr">
                <Icon name="radio" size={16} /> Journal de mission{demo?.events.length ? ` · ${demo.events.length}` : ''}
              </button>

              {demo ? (
                <div className="namib-progress" lang="fr">
                  <div><strong>Mission partagée</strong><code>{demo.run_id.slice(0, 8)}</code></div>
                  <progress aria-label="Progression de la mission partagée" value={progress} max={100} />
                  <a href="#/hq">Ouvrir Star Command</a>
                  <button type="button" className="namib-secondary" onClick={() => {
                    setSharedRunId(null)
                    sessionStorage.removeItem('namib-mission-run')
                    beginTrack()
                  }}>Quitter le replay et tracer un parcours</button>
                  <a href="#/detective/sesriem">Auditer la mission</a>
                  <button type="button" className="namib-secondary" onClick={() => openFieldDetails('explorer')}>Santé de l’explorateur</button>
                  {demo.events.length > 0 && <p>{missionEventTitle(demo.events[0])}</p>}
                  {view === 'field' && demo.status !== 'complete' && (
                    <button className="namib-secondary" type="button" disabled={sharedBusy}
                      onClick={() => void changeDemo(() => api.pauseMission(demo.status === 'running'), true)}>
                      {demo.status === 'running' ? 'Mettre en pause' : 'Reprendre'}
                    </button>
                  )}
                  {view === 'field' && <button className="namib-secondary" type="button" disabled={sharedBusy}
                    onClick={() => void changeDemo(api.resetMission, false)}>Terminer la démo</button>}
                </div>
              ) : view === 'base' ? (
                <div className="namib-telemetry">
                  <div><span><Icon name="route" size={17} /> Selected route</span><strong>{routeName}</strong></div>
                  <div><span><Icon name="locate" size={17} /> Explorer position</span><strong>{positions.explorer.map((value) => value.toFixed(4)).join(', ')}</strong></div>
                  <div><span><Icon name="check" size={17} /> Departure checks</span><strong>{completed}/3</strong></div>
                  <div><span><Icon name="alert" size={17} /> Scout observations</span><strong>{observationCount ? `${observationCount} unconfirmed` : 'None reported'}</strong></div>
                  <div><span>Route progress</span><strong>{progress}%</strong></div>
                </div>
              ) : !started ? (
                <>
                  <label className="namib-destination">
                    <span>Destination</span>
                    <span className="namib-select">
                      <Icon name="pin" size={17} />
                      <select value={planned ? '' : destination} onChange={(event) => selectDestination(event.currentTarget.value as Destination)}>
                        {planned && <option value="" disabled>Point sur la carte</option>}
                        {Object.entries(destinations).map(([id, entry]) => <option key={id} value={id}>{entry.name}</option>)}
                      </select>
                    </span>
                  </label>
                  <label className="namib-free-choice" lang="fr">
                    <input type="checkbox" checked={freeExploration} onChange={(event) => setFreeExploration(event.currentTarget.checked)} />
                    Préférer un trajet direct
                  </label>
                  <button type="button" className="namib-secondary namib-pick-button" lang="fr" aria-pressed={picking} onClick={toggleDestinationPicker}>
                    <Icon name="pin" size={18} />{picking ? 'Annuler la sélection' : 'Choisir sur la carte'}
                  </button>
                  <button type="button" className="namib-secondary" lang="fr" onClick={beginTrack} disabled={picking}>Tracer mon parcours</button>
                  <details className="namib-field-detail" lang="fr">
                    <summary>Explorer un autre secteur</summary>
                    <div className="namib-sector-options">
                      {otherSectors.map(({ name, point }) => (
                        <button type="button" key={name} className="namib-secondary" onClick={() => {
                          setFreeExploration(true)
                          selectMapPoint(point, true)
                          setFocusPoint({ point, zoom: 11 })
                        }}>{name}</button>
                      ))}
                    </div>
                  </details>
                  {planned ? <fieldset className="namib-choices" lang="fr">
                    <legend>Itinéraires simulés</legend>
                    {planned.offset > 10 && <p className="namib-location">Point ramené à la piste à {Math.round(planned.offset)} m.</p>}
                    {planned.options.map((item, index) => (
                      <label key={item.profile} className={option === index ? 'namib-choice is-selected' : 'namib-choice'}>
                        <input type="radio" name="namib-route" checked={option === index} onChange={() => {
                          setOption(index)
                          setChecked((current) => [current[0], current[1], false])
                        }} />
                        <strong>{item.profile === 'off-track' ? currentRouteLabel : routeLabels[item.profile]}</strong>
                        <small>{Math.ceil(item.minutes)} min · {(item.meters / 1000).toFixed(1)} km</small>
                      </label>
                    ))}
                    {planned.options.length > 1 && <p className="namib-location">Le détour réduit le passage sur la piste exposée du scénario.</p>}
                    {selectedPlan?.profile === 'off-track' && <p className="namib-location">{offTrackDescription}</p>}
                  </fieldset> : <fieldset className="namib-choices">
                    <legend>Choose a route</legend>
                    {destinations[destination].routes.map((id) => (
                      <label key={id} className={route === id ? 'namib-choice is-selected' : 'namib-choice'}>
                        <input type="radio" name="namib-route" value={id} checked={route === id}
                          aria-label={`${routes[id].name}, ${routes[id].minutes} minutes`} onChange={() => changeRoute(id)} />
                        <strong>{routes[id].name}</strong><small>{routes[id].minutes} min</small>
                      </label>
                    ))}
                  </fieldset>}
                  <fieldset className="namib-checklist">
                    <legend>Before departure <span>{completed}/3</span></legend>
                    {checklist.map((item, index) => (
                      <label key={item.title}>
                        <Icon name={item.icon} size={19} />
                        <span>{item.title}</span>
                        <input type="checkbox" checked={checked[index]} onChange={(event) => {
                          const value = event.currentTarget.checked
                          setChecked((previous) => previous.map((entry, i) => i === index ? value : entry))
                        }} />
                      </label>
                    ))}
                  </fieldset>
                </>
              ) : (
                <>
                  <div className="namib-progress">
                    <div><strong>{routeName}</strong><span>{progress}%</span></div>
                    <progress aria-label="Mission progress" value={progress} max={100} />
                    <p>{arrived ? 'The explorer has reached the destination.' : 'Following the simulated expedition route.'}</p>
                  </div>
                  <label className="namib-free-choice" lang="fr">
                    <input type="checkbox" checked={freeExploration} onChange={(event) => setFreeExploration(event.currentTarget.checked)} />
                    Préférer un trajet direct
                  </label>
                  <button type="button" className="namib-secondary namib-pick-button" lang="fr"
                    aria-pressed={picking} onClick={toggleDestinationPicker}>
                    <Icon name="pin" size={18} />{picking ? 'Annuler la sélection' : 'Changer de destination'}
                  </button>
                  <button type="button" className="namib-secondary" lang="fr" onClick={beginTrack} disabled={picking}>Tracer mon parcours</button>
                  {rerouted && <p className="namib-location" lang="fr">
                    {selectedPlan?.profile === 'off-track'
                      ? offTrackDescription
                      : 'Nouvel itinéraire depuis votre position.'}
                  </p>}
                </>
              )}

              {reported && (
                <a href={incidentView?.incident.deep_link ?? `/#/incidents/${observation.id}`} className="namib-alert-link">
                  <Icon name="alert" size={18} /> {incidentView?.incident.summary ?? 'CH2019 reported an incident'}<Icon name="chevron" size={16} />
                </a>
              )}

              {!demo && view === 'field' && !arrived && (
                <button className="namib-primary" type="button" disabled={completed !== 3 || picking} onClick={playOrPause}>
                  <Icon name={playing ? 'pause' : 'play'} size={19} />
                  {playing ? 'Pause mission' : started ? 'Resume mission' : 'Start mission'}
                </button>
              )}
              {!demo && view === 'field' && started && <button className="namib-secondary" type="button" onClick={resetMission}><Icon name="reset" size={17} /> Reset mission</button>}
              {!demo && view === 'field' && !started && (
                <button className="namib-secondary" type="button" disabled={sharedBusy || picking}
                  onClick={() => void changeDemo(api.startMission, true)} lang="fr">
                  {observedMission ? 'Rejoindre la démo partagée' : 'Démarrer la démo partagée'}
                </button>
              )}
              {!demo && !observedMission && view === 'field' && !started && (
                <button className="namib-secondary" type="button" disabled={sharedBusy || picking}
                  onClick={() => void changeDemo(() => api.startMission('critical'), true)} lang="fr">
                  Démarrer la démo critique
                </button>
              )}
              {(operationError || (sharedRunId && missionError)) && <p role="status" lang="fr">Liaison indisponible · dernier état conservé.</p>}
            </>
          )}

          {panel === 'hazards' && (
            <div lang="fr">
              <h1>Signalements du robot</h1>
              {!reported && discovered.length === 0 && !latestReceipt &&
                <p className="namib-location">Aucun signalement pour le moment.</p>}
              <ul className="namib-discovered">
                {reported && <li>
                  <strong>Serpent possible</strong>
                  <p>CH2019 · Observation simulée à vérifier.</p>
                  <button className="namib-secondary" type="button" onClick={() => openFieldDetails('incident')}>Voir les preuves</button>
                </li>}
                {scoutHazards.filter(({ id }) => discovered.includes(id)).map((hazard) => (
                  <li key={hazard.id}>
                    <strong>{hazard.title}</strong>
                    <p>CH2019 · Simulation</p>
                    <p>{hazard.detail}</p>
                  </li>
                ))}
                {latestReceipt && remoteObservation && <li>
                  <strong>{hazardLabels[remoteObservation.kind]}</strong>
                  <p>{latestReceipt.robot} · Signalement reçu à vérifier.</p>
                  <button className="namib-secondary" type="button" onClick={() => locate(latestReceipt.packet.position)}>Voir sur la carte</button>
                </li>}
              </ul>
              <h2>Photos de référence</h2>
              <div className="namib-wildlife">
                {wildlifePhotos.map(({ image, label, commons, author }) => (
                  <figure key={image}>
                    <img src={`/namib/wildlife/${image}.jpg`} alt={label} loading="lazy" />
                    <figcaption>{label}<a href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(commons)}`}>{author}</a></figcaption>
                  </figure>
                ))}
              </div>
            </div>
          )}

          {(panel === 'incident' || panel === 'preview') && (
            <>
              <div className="namib-panel-heading"><span className="namib-panel-icon is-amber"><Icon name="alert" size={18} /></span><span>Scout observation</span></div>
              <h1>{panel === 'preview' ? 'Preview alternate route' : incidentView?.incident.summary ?? (incidentLoadError ? 'Incident details unavailable' : 'Loading incident details…')}</h1>
              <p className="namib-location">
                CH2019 · {incidentView?.evidence.receipts[0]?.observed_at ?? '—'} · {incidentView?.evidence.uncertainty ?? '—'}
              </p>
              {panel === 'incident' && <a className="namib-alert-link" href={incidentView?.incident.deep_link ?? `/#/incidents/${observation.id}`}>Open incident review · {observation.id}</a>}
              {panel === 'incident' && (
                <>
                  <figure className="namib-evidence">
                    <img src="/namib/scout-frame.jpg" alt="Illustrative scout camera frame of a possible snake on a gravel trail" />
                    <figcaption><Icon name="camera" size={15} /> Simulated camera evidence</figcaption>
                  </figure>
                  <div className="namib-evidence-summary">
                    {incidentView ? (
                      <>
                        <strong>{incidentView.evidence.received_count} receipts · {incidentView.evidence.distinct_count} observation</strong>
                        <small>{incidentView.evidence.calculation_rule}</small>
                      </>
                    ) : (
                      <small>{incidentLoadError ? 'Shared incident evidence could not be loaded.' : 'Loading shared incident evidence…'}</small>
                    )}
                  </div>
                  <button type="button" className="namib-secondary" onClick={() => setGuide('serpent')} lang="fr">
                    <Icon name="book" size={18} /> Guide · Serpent aperçu
                  </button>
                  {incidentView && <details className="namib-receipts">
                    <summary>View source receipts</summary>
                    {incidentView?.evidence.receipts.map((receipt) => (
                      <div key={receipt.id}>{receipt.id} · {receipt.source_observation_id} · {receipt.received_at}</div>
                    ))}
                  </details>}
                  {!demo && route === 'access-road' && !arrived && elapsed <= timing.observation && (
                    <button className="namib-primary" type="button" onClick={() => openPanel('preview')}>Preview alternate route <Icon name="arrow" size={19} /></button>
                  )}
                </>
              )}
              {panel === 'preview' && (
                <>
                  <div className="namib-route-compare">
                    <div><span className="namib-line-sample" /><span>Current route</span><strong>{routes[route].minutes} min</strong></div>
                    <div><span className="namib-line-sample is-dashed" /><span>Gravel track</span><strong>{routes['gravel-track'].minutes} min</strong></div>
                  </div>
                  <p className="namib-location">Illustrative route options around the recorded observation.</p>
                  <button className="namib-primary" type="button" onClick={applyAlternate}>Use alternate route <Icon name="arrow" size={19} /></button>
                  <button className="namib-secondary" type="button" onClick={() => openPanel('incident')}>Keep current route</button>
                </>
              )}
            </>
          )}

          {selectedRobot && (
            <>
              <div className="namib-panel-heading"><span className="namib-panel-icon"><Icon name="signal" size={18} /></span><span>Robot telemetry</span></div>
              <h1>{selectedRobot.id}</h1>
              <p className="namib-location">{selectedRobot.name}</p>
              <div className="namib-telemetry">
                <div><span><Icon name="battery" size={17} /> Battery</span><strong>{batteryFor(selectedRobot)}%</strong></div>
                <div><span><Icon name="radio" size={17} /> Signal</span><strong>{selectedReading?.signal_dbm ?? (selectedRobot.id === 'CH2019' ? '−71' : '−68')} dBm</strong></div>
                <div><span><Icon name="pin" size={17} /> Position</span><strong>{positions[selectedRobot.id].map((value) => value.toFixed(4)).join(', ')}</strong></div>
                {fieldReadings.map(({ label, value, unit }) => value != null && (
                  <div key={label}><span>{label}</span><strong>{value} {unit}</strong></div>
                ))}
                {selectedReading?.water_l != null &&
                  <div><span>Réserve d’eau</span><strong>{selectedReading.water_l} L</strong></div>}
              </div>
              {selectedDevice && <p className="namib-location" lang="fr">
                Dernière télémétrie il y a {selectedDevice.age_seconds} s
                {selectedDevice.stale && ' · Liaison perdue'}
              </p>}
              {attachedRobot && <p className="namib-location">Télémétrie du robot · {staleAgeSeconds[attachedRobot.robot] !== undefined ? 'Dernière position connue' : 'Liaison active'}</p>}
              {!demo && !attachedRobot && view === 'field' && <fieldset className="namib-robot-commands" lang="fr">
                <legend>Commandes simulées</legend>
                {selectedRobot.id === 'CH2019' && <>
                  <label className="namib-free-choice">
                    <input type="checkbox" checked={automaticScout} onChange={(event) => {
                      setAutomaticScout(event.currentTarget.checked)
                      if (event.currentTarget.checked && started) scanAhead()
                      else if (activeOrder?.kind === 'scan') {
                        setOrders((current) => ({ ...current, CH2019: { kind: 'stopped', position: positions.CH2019 } }))
                      }
                    }} />
                    Scanner automatiquement le trajet
                  </label>
                  <button type="button" className="namib-secondary" disabled={arrived} onClick={() => scanAhead()}>Scanner le trajet restant</button>
                  {scan && <label className="namib-location">
                    Couverture simulée <progress aria-label="Couverture du scan" value={Math.round(scan.progress * 100)} max={100} />
                  </label>}
                </>}
                {activeOrder && <p role="status" className="namib-location">{
                  activeOrder.kind === 'stopped' ? 'À l’arrêt' : activeOrder.kind === 'patrol' ? 'En ronde'
                    : activeOrder.kind === 'scan' ? roverMoving(activeOrder, now) ? 'Scan en cours' : 'Scan terminé'
                      : roverMoving(activeOrder, now) ? 'En route' : 'Point atteint'
                }</p>}
                <div className="namib-robot-actions">
                  <button type="button" className="namib-secondary" onClick={() => {
                    setRoverDraft({ kind: 'waypoint' })
                    showOnPhone('namib-expedition-map')
                  }}>Explorer un point</button>
                  <button type="button" className="namib-secondary" onClick={() => setRoverDraft({
                    kind: 'waypoint', target: planned?.position ?? routes[route].points.at(-1),
                  })}>Même destination</button>
                  <button type="button" className="namib-secondary" onClick={() => setRoverDraft({ kind: 'patrol' })}>Ronde autour de moi</button>
                  <button type="button" className="namib-secondary" onClick={() => {
                    const id = selectedRobot.id
                    if (id === 'CH2019') setAutomaticScout(false)
                    setOrders((current) => ({ ...current, [id]: { kind: 'stopped', position: positions[id] } }))
                    setRoverDraft(null)
                  }}>Arrêter le robot</button>
                </div>
                {roverDraft?.kind === 'patrol' && <label className="namib-radius">
                  Rayon de ronde
                  <select value={patrolRadius} onChange={(event) => setPatrolRadius(Number(event.currentTarget.value))}>
                    {[50, 100, 200].map((value) => <option key={value} value={value}>{value} m</option>)}
                  </select>
                </label>}
                {roverDraft?.kind === 'waypoint' && roverDraft.target && <p className="namib-radius">
                  Objectif <strong>{roverDraft.target.map((value) => value.toFixed(4)).join(', ')}</strong>
                </p>}
                {roverDraft && <div className="namib-robot-actions">
                  <button type="button" className="namib-primary" disabled={roverDraft.kind === 'waypoint' && !roverDraft.target}
                    onClick={() => dispatchRover(selectedRobot.id, roverDraft)}>Confirmer l’envoi</button>
                  <button type="button" className="namib-secondary" onClick={() => setRoverDraft(null)}>Annuler</button>
                </div>}
              </fieldset>}
              {selectedRobot.id === 'CH2019' && reported && (
                <button className="namib-primary" type="button" onClick={() => openPanel('incident')}>Open latest observation <Icon name="arrow" size={19} /></button>
              )}
            </>
          )}

          {panel === 'explorer' && (demo?.health
            ? <MissionHealthPanel health={demo.health} age={demo.devices.wearable?.age_seconds} history={demo.wearable_history} />
            : (
            <>
              <div className="namib-panel-heading"><span className="namib-panel-icon"><Icon name="locate" size={18} /></span><span>Field status</span></div>
              <h1>Explorer</h1>
              <p className="namib-location">Simulated GPS position</p>
              <div className="namib-telemetry">
                <div><span>Mission</span><strong>{missionLabel}</strong></div>
                <div><span>Progress</span><strong>{progress}%</strong></div>
                <div><span>Position</span><strong>{positions.explorer.map((value) => value.toFixed(4)).join(', ')}</strong></div>
              </div>
              <a className="namib-secondary" href="#/bodyhealth">Ouvrir bodyHealth</a>
            </>
          ))}
          </div>
        </section>
        <div className="namib-live" role="status">{reported ? 'CH2019 reported a possible snake. The sighting is unconfirmed.' : ''}</div>
      </main>
      {warning?.severity === 'critical' && <MissionCriticalAlert key={warning.id} event={warning}
        sent={!!demo?.events.some((event) => event.kind === 'sos' && event.related_event_id === warning.id)}
        acknowledge={() => void acknowledgeWarning(warning.id)} refresh={refreshMission} />}
      {guide && <FieldGuide initialArticle={typeof guide === 'string' ? (guide === 'index' ? undefined : guide) : 'hydratation'}
        hydrationAlert={typeof guide === 'object' ? guide : undefined} position={positions.explorer}
        onClose={() => setGuide(null)} />}
    </div>
  )
}
