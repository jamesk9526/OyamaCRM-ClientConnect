import { describe, expect, it } from 'vitest'
import { appointmentInputSchema, clientInputSchema, loginSchema } from './contracts.js'

describe('API contracts', () => {
  it('normalizes login emails', () => {
    expect(loginSchema.parse({ email: ' Staff@Example.ORG ', password: 'password123' }).email).toBe('staff@example.org')
  })

  it('requires client identity while preserving explicit contact consent', () => {
    const client = clientInputSchema.parse({ firstName: 'Avery', lastName: 'Jones', okayToText: false })
    expect(client.preferredContactMethod).toBe('PHONE')
    expect(client.okayToText).toBe(false)
    expect(() => clientInputSchema.parse({ firstName: '', lastName: 'Jones' })).toThrow()
  })

  it('rejects appointments whose end is before their start', () => {
    expect(() => appointmentInputSchema.parse({ clientId: 'client-1', startsAt: '2026-08-13T16:00:00.000Z', endsAt: '2026-08-13T15:00:00.000Z', type: 'Consultation' })).toThrow()
  })
})
