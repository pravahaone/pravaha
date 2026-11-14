// Readies a Stripe sandbox for the e2e `stripe` project: turns ACH Direct
// Debit on in its default payment method configuration, which the specs pay
// with (Stripe's test bank account). The switch is per sandbox, and a person
// may have made the sandbox without it; this is the one change it makes.
// It refuses a live key: a test or sandbox key only.
//
// Usage: STRIPE_SECRET_KEY=sk_test_… pnpm starter stripe:sandbox

const key = process.env.STRIPE_SECRET_KEY ?? ''
if (!/^(sk|rk)_test_/.test(key)) {
  console.error('stripe-sandbox: STRIPE_SECRET_KEY must be a test key.')
  process.exit(1)
}

const api = async (path, body) => {
  const response = await fetch(`https://api.stripe.com/v1${path}`, {
    body: body ? new URLSearchParams(body) : undefined,
    headers: { Authorization: `Bearer ${key}` },
    method: body ? 'POST' : 'GET',
  })
  const answer = await response.json()
  if (!response.ok) {
    console.error(`stripe-sandbox: ${answer.error?.message ?? response.status}`)
    process.exit(1)
  }
  return answer
}

const { data } = await api('/payment_method_configurations?limit=100')
const configuration = data.find((each) => each.is_default)
if (!configuration) {
  console.error('stripe-sandbox: the sandbox has no default configuration.')
  process.exit(1)
}
if (configuration.us_bank_account?.available) {
  console.log('stripe-sandbox: ACH Direct Debit is already on.')
  process.exit(0)
}
const updated = await api(
  `/payment_method_configurations/${configuration.id}`,
  { 'us_bank_account[display_preference][preference]': 'on' },
)
console.log(
  updated.us_bank_account?.available
    ? 'stripe-sandbox: ACH Direct Debit is on.'
    : 'stripe-sandbox: asked for ACH Direct Debit; the account has not activated it yet (its capability is still pending).',
)
