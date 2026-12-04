import { useEffect, useRef, useState } from 'react'

export function useDeviceGps() {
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
          setFix(null)
        }
      },
      { enableHighAccuracy: false, maximumAge: 5000, timeout: 10000 },
    )
    setWatching(true)
  }

  return { fix, gpsStatus, watching, toggleGps }
}
