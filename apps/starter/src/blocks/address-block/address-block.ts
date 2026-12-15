import type { Block } from 'payload'

import { isUspsCassEnabled, getGoogleMapsApiKey } from '@pravahaone/core/env'
import { getDefaultCountry } from '@pravahaone/core/lib'
import {
  addressFields,
  coordinatesField,
  googleAddressValidation,
  placeIdFields,
} from '@pravahaone/payload-fields/address'

import config from '@/pravaha.config'

const country = getDefaultCountry(config.site.country)
const lookup = googleAddressValidation({
  apiKey: getGoogleMapsApiKey(),
  uspsCass: isUspsCassEnabled(),
})

export const AddressBlock: Block = {
  slug: 'address',
  interfaceName: 'AddressBlock',
  fields: [
    {
      name: 'addresses',
      type: 'array',
      maxRows: 2,
      admin: {
        initCollapsed: true,
        components: {
          RowLabel: {
            clientProps: { defaultCountry: country },
            path: '@pravahaone/payload-fields/address/client#AddressRowLabel',
          },
        },
      },
      fields: [
        lookup.search,
        {
          type: 'row',
          fields: [
            { name: 'label', type: 'text', admin: { width: '25%' } },
            ...addressFields({ defaultCountry: () => country }),
            ...placeIdFields(),
            coordinatesField(),
            ...lookup.columns,
          ],
        },
        lookup.check,
      ],
    },
  ],
}
