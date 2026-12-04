import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { afterEach, expect, it, vi } from 'vitest'
import { mockFetch } from '../test/fetch'
import { forecast, snapshot } from '../test/fixtures'
import { FieldConditions } from './FieldConditions'
import { useDeviceGps } from './useDeviceGps'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function Screen({ locate = () => {} }: { locate?: () => void }) {
  return <FieldConditions gps={useDeviceGps()} locate={locate} />
}

const position = {
  timestamp: 1,
  coords: {
    latitude: -24.501, longitude: 15.78797, accuracy: 11.6, altitude: null,
    altitudeAccuracy: null, heading: null, speed: null,
  },
} as GeolocationPosition

function fakeGps() {
  const watchPosition = vi.fn<(position: PositionCallback, error: PositionErrorCallback) => number>(() => 0)
  const clearWatch = vi.fn()
  vi.stubGlobal('navigator', Object.create(navigator, { geolocation: { value: { watchPosition, clearWatch } } }))
  return { watchPosition, clearWatch }
}

function fakeWeather() {
  return mockFetch((url) => ({
    body: url.startsWith('/api/cockpit/forecast')
      ? forecast
      : { ...snapshot, environment: { ...snapshot.environment, sandstorm: true } },
  }))
}

it('keeps device coordinates local and clears them when location permission is revoked', async () => {
  const gps = fakeGps()
  const weatherRequests = fakeWeather()
  const locate = vi.fn()
  render(<Screen locate={locate} />)
  expect(screen.getByText('Chargement du bulletin…')).toBeTruthy()
  expect(await screen.findByText('Tempête de sable signalée dans la simulation.')).toBeTruthy()
  expect(screen.getByText('46.5 °C')).toBeTruthy()
  const preview = (await screen.findByText('Prévisions simulées')).closest('details')!
  fireEvent.click(within(preview).getByText('Prévisions simulées'))
  expect(within(preview).getByText('90 %')).toBeTruthy()

  expect(gps.watchPosition).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Activer le GPS' }))
  expect(screen.getByText('Recherche de la position…')).toBeTruthy()
  const [onPosition, onError] = gps.watchPosition.mock.calls[0]
  act(() => onPosition(position))
  expect(screen.getByText('-24.50100, 15.78797 · ± 12 m')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Voir ma position' }))
  expect(locate).toHaveBeenCalledOnce()
  expect(weatherRequests.mock.calls.map(([url]) => url).sort()).toEqual(['/api/cockpit', '/api/cockpit/forecast?hours=6'])

  act(() => onError({ code: 1 } as GeolocationPositionError))
  expect(gps.clearWatch).toHaveBeenCalledWith(0)
  expect(screen.getByText('Autorisez la localisation dans votre navigateur.')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Voir ma position' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Activer le GPS' })).toBeTruthy()
})

it('recovers from a temporary GPS error and releases the subscription on stop and unmount', () => {
  const gps = fakeGps()
  fakeWeather()
  const view = render(<Screen />)
  fireEvent.click(screen.getByRole('button', { name: 'Activer le GPS' }))
  const [onPosition, onError] = gps.watchPosition.mock.calls[0]
  act(() => onError({ code: 2 } as GeolocationPositionError))
  expect(screen.getByText('Position momentanément indisponible.')).toBeTruthy()
  expect(gps.clearWatch).not.toHaveBeenCalled()
  act(() => onPosition(position))
  fireEvent.click(screen.getByRole('button', { name: 'Désactiver le GPS' }))
  expect(screen.queryByText(/± 12 m/)).toBeNull()
  expect(gps.clearWatch).toHaveBeenCalledTimes(1)

  fireEvent.click(screen.getByRole('button', { name: 'Activer le GPS' }))
  view.unmount()
  expect(gps.clearWatch).toHaveBeenCalledTimes(2)
})

it('shows an unsupported GPS and explicit weather failures', async () => {
  vi.stubGlobal('navigator', Object.create(navigator, { geolocation: { value: undefined } }))
  mockFetch(() => ({ status: 503 }))
  render(<Screen />)

  fireEvent.click(screen.getByRole('button', { name: 'Activer le GPS' }))
  expect(screen.getByText('GPS indisponible dans ce navigateur.')).toBeTruthy()
  expect(await screen.findByText('Bulletin indisponible.')).toBeTruthy()
  expect(await screen.findByText('Prévisions indisponibles.')).toBeTruthy()
})

it('retains the last weather bulletin when a later request fails', async () => {
  vi.useFakeTimers()
  let unavailable = false
  mockFetch((url) => {
    if (url.startsWith('/api/cockpit/forecast')) return { body: [] }
    return unavailable ? { status: 503 } : { body: snapshot }
  })
  render(<Screen />)
  await act(async () => { await vi.advanceTimersByTimeAsync(0) })
  expect(screen.getByText('46.5 °C')).toBeTruthy()
  expect(screen.queryByText('Prévisions simulées')).toBeNull()

  unavailable = true
  await act(async () => { await vi.advanceTimersByTimeAsync(10_000) })
  expect(screen.getByText('Dernier bulletin reçu affiché.')).toBeTruthy()
  expect(screen.getByText('46.5 °C')).toBeTruthy()
})
