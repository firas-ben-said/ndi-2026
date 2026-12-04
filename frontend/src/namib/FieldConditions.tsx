import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { usePoll } from '../usePoll'
import { missionTime } from './missionEvents'

const forecast = () => api.forecast(6)

export function FieldConditions() {
  const { data: current, error: currentError } = usePoll(api.cockpit, 10_000)
  const { data: hours, error: forecastError } = usePoll(forecast, 60_000)
  const [fix, setFix] = useState<GeolocationPosition | null>(null)
  const [gpsStatus, setGpsStatus] = useState('')
  const [watching, setWatching] = useState(false)
  const watch = useRef<number | null>(null)

  useEffect(() => () => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current)
  }, [])

  function toggleGps() {
    if (!navigator.geolocation) {
      setGpsStatus('GPS indisponible dans ce navigateur.')
      return
    }
    if (watch.current !== null) {
      navigator.geolocation.clearWatch(watch.current)
      watch.current = null
      setWatching(false)
      setGpsStatus('')
      setFix(null)
      return
    }
    setGpsStatus('Recherche de la position…')
    watch.current = navigator.geolocation.watchPosition(
      (position) => { setFix(position); setGpsStatus('') },
      ({ code }) => {
        setGpsStatus(code === 1 ? 'Autorisez la localisation dans votre navigateur.' : 'Position momentanément indisponible.')
        if (code === 1 && watch.current !== null) {
          navigator.geolocation.clearWatch(watch.current)
          watch.current = null
          setWatching(false)
        }
      },
      { enableHighAccuracy: false, maximumAge: 5000, timeout: 10000 },
    )
    setWatching(true)
  }

  return (
    <section className="namib-field-conditions" lang="fr">
      <h1>Conditions de terrain</h1>
      <p className="namib-location">Bulletin simulé{current && ` · ${missionTime(current.time)}`}</p>
      {currentError && <p role="status">{current ? 'Dernier bulletin reçu affiché.' : 'Bulletin indisponible.'}</p>}
      {current ? (
        <dl className="namib-field-readings">
          <div><dt>Air</dt><dd>{current.environment.air_temp_c} °C</dd></div>
          <div><dt>Vent</dt><dd>{current.environment.wind_kmh} km/h</dd></div>
          <div><dt>Humidité</dt><dd>{current.environment.humidity_pct} %</dd></div>
        </dl>
      ) : !currentError && <p role="status">Chargement du bulletin…</p>}
      {current?.environment.sandstorm && <p className="namib-location">Tempête de sable signalée dans la simulation.</p>}
      {hours && hours.length > 0 && (
        <details className="namib-field-detail">
          <summary>Prévisions simulées</summary>
          <table>
            <thead><tr><th>Heure</th><th>Air</th><th>Vent</th><th>Tempête</th></tr></thead>
            <tbody>{hours.map((hour) => (
              <tr key={hour.time}><td>{missionTime(hour.time)}</td><td>{hour.air_temp_c} °C</td><td>{hour.wind_kmh} km/h</td><td>{hour.storm_risk_pct} %</td></tr>
            ))}</tbody>
          </table>
        </details>
      )}
      {forecastError && <p role="status">Prévisions indisponibles.</p>}
      <div className="namib-device-gps">
        <h2>GPS de cet appareil</h2>
        <button type="button" className="namib-secondary" onClick={toggleGps}>
          {watching ? 'Désactiver le GPS' : 'Activer le GPS'}
        </button>
        {gpsStatus && <p role="status">{gpsStatus}</p>}
        {fix && <p>{fix.coords.latitude.toFixed(5)}, {fix.coords.longitude.toFixed(5)} · ± {Math.round(fix.coords.accuracy)} m</p>}
        <p className="namib-location">Position affichée sur cet appareil uniquement.</p>
      </div>
    </section>
  )
}
