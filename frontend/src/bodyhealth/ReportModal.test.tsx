import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReportModal } from './ReportModal'

afterEach(cleanup)

describe('<ReportModal />', () => {
  it('closes on Escape', () => {
    const onClose = vi.fn()
    render(<ReportModal sex="male" busy={false} onSubmit={() => {}} onClose={onClose} />)
    expect(screen.getByRole('dialog', { name: /signaler/i })).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
