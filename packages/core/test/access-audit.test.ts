import { describe, expect, it } from 'vitest'

import type { Access } from 'payload'

import {
  anyone,
  auditAccess,
  can,
  createAccessRegistry,
  getAccessDeclaration,
  declareCapabilities,
  attachAccessDeclaration,
  nobody,
  attachOwnerDeclaration,
  published,
} from '../src/access'

/**
 * The audit behind `payload access:check`: every operation is
 * traced to what its rule declares, and what cannot be traced is the
 * finding.
 */
describe('auditAccess', () => {
  const access = createAccessRegistry()
  declareCapabilities(access, 'audit', [
    { description: 'Keeps the widgets.', key: 'audit.widgets' },
    { description: 'Reads the widgets.', key: 'audit.read' },
  ])
  const inline: Access = ({ req: { user } }) => Boolean(user)
  const signedIn: Access = ({ req: { user } }) => Boolean(user)
  const widgets = {
    create: attachAccessDeclaration((() => true) as Access, {
      kind: 'signed-in',
    }),
    delete: can('audit.widgets'),
    read: attachOwnerDeclaration(signedIn, ['audit.read', 'audit.widgets']),
    update: attachOwnerDeclaration((() => true) as Access, ['audit.widgets']),
  }
  const own = new Map<string, Access | undefined>([
    ['collections.widgets.create', widgets.create],
    ['collections.widgets.delete', widgets.delete],
    ['collections.widgets.read', widgets.read],
    ['collections.widgets.update', widgets.update],
    ['collections.gadgets.create', can('audit.gizmos')],
    ['collections.gadgets.delete', nobody],
    ['collections.gadgets.read', published],
    ['collections.gadgets.update', inline],
    ['collections.legacy.create', (() => false) as Access],
    ['collections.legacy.read', anyone],
    ['collections.payload-jobs.read', inline],
    ['globals.settings.read', anyone],
    ['globals.settings.update', can('audit.widgets')],
  ])

  it('traces every rule a helper made to what it declared', () => {
    const { entries } = auditAccess(access, own)
    const byOperation = Object.fromEntries(
      entries.map((entry) => [entry.operation, entry]),
    )
    expect(byOperation['widgets.create']?.kind).toBe('signed-in')
    expect(byOperation['widgets.read']).toMatchObject({
      capabilities: ['audit.read', 'audit.widgets'],
      kind: 'owner',
    })
    expect(byOperation['widgets.delete']).toMatchObject({
      capabilities: ['audit.widgets'],
      kind: 'capability',
    })
    expect(byOperation['gadgets.delete']?.kind).toBe('nobody')
    expect(byOperation['gadgets.read']?.kind).toBe('public:published')
    expect(byOperation['legacy.read']?.kind).toBe('public')
    expect(byOperation['settings (global).update']?.kind).toBe('capability')
    expect(getAccessDeclaration(inline)).toBeUndefined()
  })

  it('finds what it cannot trace, and leaves Payload’s own collections alone', () => {
    const { findings } = auditAccess(access, own)
    expect(
      findings.map((finding) => [finding.operation, finding.detail]),
    ).toEqual([
      ['gadgets.create', 'unregistered:audit.gizmos'],
      ['gadgets.update', 'untraceable'],
      ['legacy.create', 'untraceable'],
      ['legacy.delete', 'unnamed'],
      ['legacy.update', 'unnamed'],
    ])
  })
})
