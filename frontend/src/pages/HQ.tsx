import { useState } from 'react'
import { api, type MissionView } from '../api'
import { AlertBanner } from '../components/AlertBanner'
import { missionEventTitle, missionPosition, missionTime } from '../namib/missionEvents'
import { usePoll } from '../usePoll'
import './hq.css'

const STATUS = { nominal: 'Nominal', attention: 'Attention', danger: 'Danger' } as const
const loadMission = async () => ({ mission: await api.mission() })

// QG « Star Command »: what the HQ watches remotely.
export function HQ() {
  const { data: s, error } = usePoll(api.hq, 5000)
  const { data: replay, error: missionError, refresh } = usePoll(loadMission, 1000)
  if (replay?.mission) return <MissionHQ mission={replay.mission} connectionError={missionError} refresh={refresh} />
  if (!s) return <p aria-busy="true">{error ?? 'Liaison avec le QG…'}</p>
  return (
    <section className="hq-workspace" lang="fr">
      {(replay || missionError) && <AlertBanner />}
      <header className="hq-heading">
        <h1>QG Star Command</h1>
        <p className={`hq-state status-${s.status}`}><span>{STATUS[s.status]}</span> · Simulation</p>
      </header>
      <dl className="hq-readings">
        <div>
          <dt>Position</dt>
          <dd>{s.position.distance_to_camp_km} km du camp</dd>
          <dd className="hq-meta">{s.position.lat}, {s.position.lon}</dd>
        </div>
        <div>
          <dt>Constantes</dt>
          <dd>{s.vitals.heart_rate_bpm} bpm · {s.vitals.body_temp_c} °C</dd>
          <dd className="hq-meta">Hydratation {s.vitals.hydration_pct} %</dd>
        </div>
        <div>
          <dt>Vigilance</dt>
          <dd>{s.vigilance}{s.vigilance_overdue && ' (test en retard)'}</dd>
        </div>
        <div>
          <dt>Alertes</dt>
          <dd>{s.active_alerts} actives, {s.critical_alerts} critiques</dd>
        </div>
        <div>
          <dt>Protocoles à faire</dt>
          <dd>{s.tasks_due}</dd>
        </div>
      </dl>
    </section>
  )
}

function MissionHQ({ mission, connectionError, refresh }: {
  mission: MissionView
  connectionError: string | null
  refresh: () => Promise<void>
}) {
  const [acknowledging, setAcknowledging] = useState<string | null>(null)
  const [ackError, setAckError] = useState(false)
  const wearable = mission.devices.wearable

  async function acknowledge(id: string) {
    setAcknowledging(id)
    setAckError(false)
    try {
      await api.acknowledgeMissionHQ(id)
      await refresh()
    } catch {
      setAckError(true)
    } finally {
      setAcknowledging(null)
    }
  }

  return (
    <section className="hq-workspace" lang="fr">
      <header className="hq-heading">
        <h1>QG Star Command</h1>
        <p>Sesriem Canyon · Mission <code>{mission.run_id.slice(0, 8)}</code></p>
        <span className="hq-state">Simulation</span>
      </header>
      {connectionError && <p role="status">Liaison interrompue · dernier état reçu.</p>}
      {wearable && <dl className="hq-readings hq-replay-readings">
        <div>
          <dt>Dernière position de l’explorateur</dt>
          <dd>{missionPosition(wearable.reading.position)}</dd>
          <dd className="hq-meta">{missionTime(wearable.reading.observed_at)}</dd>
        </div>
        <div>
          <dt>Hydratation simulée</dt>
          <dd>{wearable.reading.reading.hydration_pct} %</dd>
        </div>
      </dl>}
      <h2>Journal de mission</h2>
      {ackError && <p role="alert">Accusé de réception indisponible. Réessayez.</p>}
      {mission.events.length === 0 && <p className="hq-empty">En attente d’événements.</p>}
      <ol className="hq-timeline">
        {mission.events.map((event) => (
          <li key={event.id} data-severity={event.severity} data-acknowledged={Boolean(event.hq_acknowledged_at)}>
            <time dateTime={event.observed_at}>{missionTime(event.observed_at)}</time>
            <div className="hq-event">
              <strong>{missionEventTitle(event)}</strong>
              <p>{event.source} · observé à {missionTime(event.observed_at)} · reçu à {missionTime(event.received_at)}</p>
              <p>Position de la source {missionPosition(event.position)}{event.measurement_pct !== null && ` · ${event.measurement_pct} %`}</p>
              {event.evidence_id && <a href={`#/incidents/${encodeURIComponent(event.evidence_id)}`}>Voir les preuves</a>}
              <p className="hq-meta"><code>{event.id}</code></p>
              {event.hq_acknowledged_at
                ? <p className="hq-ack">Accusé par le QG à {missionTime(event.hq_acknowledged_at)}</p>
                : <button type="button" disabled={acknowledging !== null} onClick={() => void acknowledge(event.id)}>Accuser réception</button>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
