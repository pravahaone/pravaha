import type {
  Config,
  LabelFunction,
  Payload,
  SanitizedConfig,
  StaticLabel,
} from 'payload'

import { getPayloadConfig } from '@pravahaone/shared/payload'

import { requirePravahaRegistry } from './registry'

/**
 * A value a legal document states that a setting decides, a number or an
 * address. `read` answers it without its unit, which the sentence holds;
 * `null` where it does not apply.
 */
export type PolicyValue = {
  label: LabelFunction | StaticLabel
  read: (payload: Payload) => null | Promise<null | string> | string
}

/**
 * What a legal document covers while a setting turns it on. `coveredBy`
 * names the document types that must: the privacy policy where it names
 * none, and the cookie policy too for what the browser keeps.
 */
export type PolicyFeature = {
  coveredBy?: readonly string[]
  label: LabelFunction | StaticLabel
  on: (payload: Payload) => boolean | Promise<boolean>
}

/**
 * What modules declare to the legal documents: the values a policy may promise,
 * and the features it may cover.
 */
export type PolicyRegistrations = {
  features: Map<string, PolicyFeature>
  values: Map<string, PolicyValue>
}

/**
 * Declares the values a module decides that a legal document may promise,
 * and the features it may switch on, each by a name the document's text
 * uses. A name declared twice keeps the later declaration.
 */
export const registerPolicy = (
  config: Config,
  {
    features = {},
    values = {},
  }: {
    features?: Readonly<Record<string, PolicyFeature>>
    values?: Readonly<Record<string, PolicyValue>>
  },
): Config => {
  const { policy } = requirePravahaRegistry(config)
  for (const [name, feature] of Object.entries(features)) {
    policy.features.set(name, feature)
  }
  for (const [name, value] of Object.entries(values)) {
    policy.values.set(name, value)
  }
  return config
}

/** Returns every declared value and feature, by name. */
export const getPolicy = (
  source: Config | Payload | SanitizedConfig,
): PolicyRegistrations =>
  requirePravahaRegistry(getPayloadConfig(source)).policy

/**
 * Returns each declared value as the configuration has it now, by name: `null`
 * where the setting does not apply. A reader that throws is logged and
 * left out, since a value that could not be read is unknown, not gone.
 */
export const getLivePolicyValues = async (
  payload: Payload,
): Promise<Map<string, null | string>> => {
  const live = new Map<string, null | string>()
  for (const [name, value] of getPolicy(payload).values) {
    try {
      live.set(name, await value.read(payload))
    } catch (error) {
      payload.logger.error({
        err: error,
        msg: `policy: the value ${name} could not be read; left as stated`,
      })
    }
  }
  return live
}

/** Returns the names of the declared features switched on now. */
export const getLivePolicyFeatures = async (
  payload: Payload,
): Promise<Set<string>> => {
  const on = new Set<string>()
  for (const [name, feature] of getPolicy(payload).features) {
    if (await Promise.resolve(feature.on(payload)).catch(() => false)) {
      on.add(name)
    }
  }
  return on
}
