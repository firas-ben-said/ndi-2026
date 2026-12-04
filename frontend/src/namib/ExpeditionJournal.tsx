import type { MissionEvent, RobotReceipt } from '../api'
import { missionEventTitle, missionPosition, missionTime } from './missionEvents'
import { hazardLabels, scoutHazards, type ScoutHazardId } from './scoutHazards'

export function ExpeditionJournal({ events, discovered, receipts, samples, onLocate }: {
  events: MissionEvent[]
  discovered: ScoutHazardId[]
  receipts: RobotReceipt[]
  samples: RobotReceipt[]
  onLocate: (position: MissionEvent['position']) => void
}) {
  const sightings = [...discovered].reverse().map((id) => scoutHazards.find((hazard) => hazard.id === id)!)
  const reports = receipts.flatMap(({ robot, packet }) => packet.observation
    ? [{ robot, packet, observation: packet.observation }]
    : [])
  return (
    <section className="namib-journal" lang="fr">
      <h1>Journal de mission</h1>
      <p className="namib-location">Alertes, observations et état des liaisons</p>
      {!events.length && !sightings.length && !reports.length && (
        <p className="namib-journal-empty">Le journal se remplit pendant la mission. Lancez la démo partagée ou envoyez CH2019 en reconnaissance.</p>
      )}
      <ol className="namib-timeline">
        {reports.map(({ robot, packet, observation }) => (
          <li key={`${robot}:${packet.sequence}`}>
            <time dateTime={packet.observed_at}>{missionTime(packet.observed_at)}</time>
            <div>
              <strong>{hazardLabels[observation.kind]}</strong>
              <p>{robot} · Détection transmise · À vérifier</p>
              {observation.confidence != null && <p>Confiance du modèle {Math.round(observation.confidence * 100)} %</p>}
              <button type="button" onClick={() => onLocate(packet.position)}>Voir sur la carte</button>
            </div>
          </li>
        ))}
        {events.map((event) => (
          <li key={event.id}>
            <time dateTime={event.observed_at}>{missionTime(event.observed_at)}</time>
            <div>
              <strong>{missionEventTitle(event)}</strong>
              <p>{event.source} · {event.acknowledged_at ? 'Acquitté' : 'Simulation'}</p>
              <button type="button" onClick={() => onLocate(event.position)}>Voir sur la carte</button>
            </div>
          </li>
        ))}
        {sightings.map((hazard) => (
          <li key={hazard.id}>
            <span>CH2019</span>
            <div>
              <strong>{hazard.title}</strong>
              <p>Observation simulée · {missionPosition(hazard.position)}</p>
              <button type="button" onClick={() => onLocate(hazard.position)}>Voir sur la carte</button>
            </div>
          </li>
        ))}
      </ol>
      {samples.length > 0 && (
        <details className="namib-field-detail">
          <summary>Dernières mesures des robots</summary>
          <table>
            <thead><tr><th>Heure</th><th>Robot</th><th>Batterie</th><th>Signal</th></tr></thead>
            <tbody>{samples.slice(0, 8).map(({ robot, packet }) => (
              <tr key={`${robot}:${packet.sequence}`}>
                <td>{missionTime(packet.observed_at)}</td><td>{robot}</td>
                <td>{packet.reading.battery_pct} %</td><td>{packet.reading.signal_dbm} dBm</td>
              </tr>
            ))}</tbody>
          </table>
        </details>
      )}
    </section>
  )
}
