import { afterEach, describe, expect, it } from 'vitest'
import { clearPendingPortfolioFiles, getPendingPortfolioFiles, setPendingPortfolioFiles } from './onboarding-store'

afterEach(clearPendingPortfolioFiles)

describe('pending portfolio files', () => {
  it('stores a snapshot of the selected files and replaces the previous selection', () => {
    const image = new File(['first'], 'first.png', { type: 'image/png' })
    const selection = [image]
    setPendingPortfolioFiles(selection)
    selection.length = 0
    expect(getPendingPortfolioFiles()).toEqual([image])
    const next = new File(['next'], 'next.png', { type: 'image/png' })
    setPendingPortfolioFiles([next])
    expect(getPendingPortfolioFiles()).toEqual([next])
  })

  it('clears files after onboarding', () => {
    setPendingPortfolioFiles([new File(['image'], 'image.png')])
    clearPendingPortfolioFiles()
    expect(getPendingPortfolioFiles()).toEqual([])
  })
})
