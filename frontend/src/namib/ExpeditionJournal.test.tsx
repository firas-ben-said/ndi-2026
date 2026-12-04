import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, expect, it, vi } from 'vitest'
import type { RobotReceipt } from '../api'
import { hydrationWarning } from '../test/fixtures'
import { ExpeditionJournal } from './ExpeditionJournal'
import { scoutHazards } from './scoutHazards'

afterEach(cleanup)

it('distinguishes transmitted observations, simulated incidents and raw telemetry', () => {
  const [sighting] = scoutHazards
  const event = { ...hydrationWarning, acknowledged_at: hydrationWarning.received_at }
  const report: RobotReceipt = {
    robot: 'CH2019',
    received_at: event.received_at,
    packet: {
      sequence: 7,
      observed_at: event.observed_at,
      position: [-24.5, 15.8],
      reading: { battery_pct: 42, signal_dbm: -63, water_l: null },
      observation: { kind: 'oryx', confidence: 0.62 },
      environment: null,
    },
  }
  const raw: RobotReceipt = { ...report, packet: { ...report.packet, sequence: 8, observation: null } }
  const withoutScore: RobotReceipt = {
    ...report,
    packet: { ...report.packet, sequence: 9, observation: { kind: 'jackal', confidence: null } },
  }
  const locate = vi.fn()
  render(<ExpeditionJournal events={[event]} discovered={[sighting.id]}
    receipts={[report, raw, withoutScore]} samples={[raw]} onLocate={locate} />)

  expect(screen.getAllByText('CH2019 · Détection transmise · À vérifier')).toHaveLength(2)
  expect(screen.getByText('Confiance du modèle 62 %')).toBeTruthy()
  expect(screen.getByText('wearable · Acquitté')).toBeTruthy()
  expect(screen.getByText(/Observation simulée ·/)).toBeTruthy()
  fireEvent.click(screen.getByText('Dernières mesures des robots'))
  expect(screen.getByRole('cell', { name: '42 %' })).toBeTruthy()
  expect(screen.getByRole('cell', { name: '-63 dBm' })).toBeTruthy()

  for (const button of screen.getAllByRole('button', { name: 'Voir sur la carte' })) fireEvent.click(button)
  expect(locate.mock.calls).toEqual([
    [report.packet.position], [withoutScore.packet.position], [event.position], [sighting.position],
  ])
})
