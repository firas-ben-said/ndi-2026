import type { MissionView, MissionWearableSample } from '../api'
import { Anatomy3D } from '../bodyhealth/Anatomy3D'
import { missionTime } from './missionEvents'
import '../bodyhealth/bodyhealth.css'

const riskLabel = { normal: 'Stable', warning: 'Attention', critical: 'Critique' } as const

export function MissionHealthPanel({ health, age, history }: {
  health: NonNullable<MissionView['health']>
  age?: number
  history?: MissionWearableSample[]
}) {
  return (
    <div className="namib-mission-health" lang="fr">
      <h1>Santé de l’explorateur</h1>
      <p className="namib-location">Bracelet simulé · {riskLabel[health.risk]}{age !== undefined && ` · mesure il y a ${age} s`}</p>
      <dl className="namib-mission-vitals">
        {health.metrics.map((metric) => (
          <div key={metric.id} data-status={metric.status}>
            <dt>{metric.label}</dt>
            <dd>{metric.value === null ? 'Indisponible' : `${metric.value} ${metric.unit}`}</dd>
          </div>
        ))}
      </dl>
      {history && history.length > 0 && <details className="namib-field-detail">
        <summary>Historique du bracelet · {history.length} mesures</summary>
        <table aria-label="Dernières mesures simulées">
          <thead><tr><th>Heure</th><th>Pouls</th><th>Temp.</th><th>SpO₂</th><th>Hydr.</th></tr></thead>
          <tbody>{history.slice(-6).reverse().map(({ sequence, observed_at, reading }) => (
            <tr key={sequence}>
              <td><time dateTime={observed_at}>{missionTime(observed_at)}</time></td>
              <td>{reading.heart_rate_bpm} bpm</td><td>{reading.body_temp_c} °C</td>
              <td>{reading.spo2_pct} %</td><td>{reading.hydration_pct} %</td>
            </tr>
          ))}</tbody>
        </table>
      </details>}
      <div className="bh namib-health-anatomy">
        <Anatomy3D zones={health.zones} risk={health.risk} />
      </div>
    </div>
  )
}
