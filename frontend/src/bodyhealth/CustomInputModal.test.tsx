import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BodyHealth } from '../api'
import { CustomInputModal } from './CustomInputModal'

afterEach(cleanup)

const data = { metrics: [], resp_rate_bpm: 16, activity_score: 60, activity: 'repos' } as unknown as BodyHealth

describe('<CustomInputModal />', () => {
  it('closes on Escape', () => {
    const onClose = vi.fn()
    render(<CustomInputModal data={data} busy={false} onApply={() => {}} onClose={onClose} />)
    expect(screen.getByRole('dialog', { name: /saisie télémétrique/i })).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
