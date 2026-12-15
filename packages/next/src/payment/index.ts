/**
 * The payment module's sections: the form a member reports a payment sent
 * outside the processor with, what a record shows while that report is
 * open, and the reported donations, which have no record yet. Each imports
 * the plugin by its package entries, never a relative path, so an app may
 * copy one as a registry item.
 *
 * @packageDocumentation
 */
export { PaymentWays } from './payment-ways'
export { PaymentReportForm } from './payment-report-form'
export { ReportedDonations } from './reported-donations'
export { ReportedPayment } from './reported-payment'
