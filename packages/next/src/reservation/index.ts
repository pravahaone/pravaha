/**
 * The reservation module's sections: the member's bookings with the dialogs
 * that request and edit one, a visitor's stay by its link, the events pages
 * (server-rendered), the ticket, and the check-in desks of an event and of
 * a house. Each imports the plugin by its package entries, never a relative
 * path, so an app may copy one as a registry item.
 *
 * @packageDocumentation
 */
export { EventDetail } from './event-detail'
export { EventList } from './event-list'
export { ReservationsSection } from './reservations-section'
export { RegistrationsSection } from './registrations-section'
export { VisitorStaySection } from './visitor-stay-section'
export { Ticket } from './ticket'
export { CheckInHome } from './check-in-home'
export { CheckInList } from './check-in-list'
export { CheckInScreen } from './check-in-screen'
export { StayCheckInHome } from './stay-check-in-home'
export { HouseDayView } from './house-day'
export { HouseStaySheet } from './house-stay-sheet'
export { TicketScanner } from './ticket-scanner'
export { CodeJump } from './code-jump'
export { PayNowButton } from './pay-now-button'
export { PartyFields } from './party-fields'
export {
  moneyAction,
  paymentLabel,
  PriceChooser,
  quoteLabel,
  type MoneyAction,
} from './price-chooser'
