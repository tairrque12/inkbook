import { afterEach, describe, expect, it } from 'vitest'
import {
  clearPendingPortfolioFiles,
  clearPendingSignupPassword,
  getPendingPortfolioFiles,
  getPendingSignupPassword,
  setPendingPortfolioFiles,
  setPendingSignupPassword,
} from './onboarding-store'

afterEach(() => {
  clearPendingPortfolioFiles()
  clearPendingSignupPassword()
})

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

describe('pending signup password (CodeQL js/clear-text-storage-of-sensitive-data)', () => {
  it('keeps the password only in memory — never returns undefined after set', () => {
    setPendingSignupPassword('s3cret-pass!')
    expect(getPendingSignupPassword()).toBe('s3cret-pass!')
  })

  it('clears the in-memory password after account creation', () => {
    setPendingSignupPassword('s3cret-pass!')
    clearPendingSignupPassword()
    expect(getPendingSignupPassword()).toBeNull()
  })

  it('replaces a previous pending password', () => {
    setPendingSignupPassword('old-password')
    setPendingSignupPassword('new-password')
    expect(getPendingSignupPassword()).toBe('new-password')
  })
})
