import type { Block } from 'payload'

import {
  defaultCountry,
  googleAddressUspsCass,
  googleMapsApiKey,
} from '@pravahaone/core/env'
import {
  addressFields,
  coordinatesField,
  googleAddressValidation,
  placeIdFields,
} from '@pravahaone/payload-fields/address'

const country = defaultCountry()
const lookup = googleAddressValidation({
  apiKey: googleMapsApiKey(),
  uspsCass: googleAddressUspsCass(),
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
