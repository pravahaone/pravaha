import configPromise from '@payload-config'
import { getPayload } from 'payload'

/** Returns this site's Payload, for the modules' server reads to bind to. */
export const loadPayload = () => getPayload({ config: configPromise })
