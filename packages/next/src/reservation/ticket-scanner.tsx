'use client'

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useTransition,
} from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { useRefusalMessage } from '@pravahaone/core/react'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import { checkInRegistrationByCode } from '@pravahaone/payload-reservation/api'
import {
  ticketCodeFromScan,
  type CheckInRegistration,
} from '@pravahaone/payload-reservation/lib'
import { DialogBody } from '@pravahaone/ui/components/feedback/dialog-body'
import { Button } from '@pravahaone/ui/components/ui/button'
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@pravahaone/ui/components/ui/dialog'

import { TicketSheet } from './ticket-sheet'

/** How often a frame is read while nothing is on screen. */
const FRAME_MS = 250

/**
 * The time within which a code read again is the same ticket still in
 * front of the camera.
 */
const SAME_TICKET_MS = 4000

/** The width a frame is read at by jsQR: a ticket's QR fills enough of it. */
const READ_WIDTH = 640

/**
 * The browser's own reader, where it has one; not yet in TypeScript's DOM
 * types.
 */
type NativeDetector = {
  new (options: { formats: string[] }): {
    detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>
  }
  getSupportedFormats?: () => Promise<string[]>
}

type ReadFrame = (video: HTMLVideoElement) => Promise<null | string>

/**
 * Returns a reader of QR codes in the video's current frame: the browser's
 * own where it reads QR codes, else jsQR over the frame drawn to a canvas.
 */
const qrReader = async (): Promise<ReadFrame> => {
  const Native = (globalThis as { BarcodeDetector?: NativeDetector })
    .BarcodeDetector
  const formats = Native
    ? await (Native.getSupportedFormats?.() ?? Promise.resolve([])).catch(
        () => [] as string[],
      )
    : []
  if (Native && formats.includes('qr_code')) {
    const detector = new Native({ formats: ['qr_code'] })
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null
  }
  const loaded = (await import('jsqr')).default
  // The package is CommonJS: a bundler hands over its exports or its default.
  const jsQR =
    typeof loaded === 'function'
      ? loaded
      : (loaded as unknown as { default: typeof loaded }).default
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  return async (video) => {
    if (!context || !video.videoWidth) return null
    const scale = Math.min(1, READ_WIDTH / video.videoWidth)
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    const frame = context.getImageData(0, 0, canvas.width, canvas.height)
    return (
      jsQR(frame.data, frame.width, frame.height, {
        inversionAttempts: 'dontInvert',
      })?.data ?? null
    )
  }
}

type Camera = 'off' | 'on' | 'starting' | 'unavailable'

export type TicketScannerProps = {
  /**
   * The event whose desk list this is: a ticket for another event is named,
   * not checked in.
   */
  event: { id: string; title: string }
  locale: string
}

/**
 * The ticket scanner on an event's desk list: the camera in the page, with
 * the party a ticket names shown over it. The QR code is read by the
 * browser's own `BarcodeDetector` where it reads QR codes, else by jsQR,
 * loaded only then. The ticket sheet checks the party in; after it, the
 * camera is ready for the next guest, and a ticket left in front of it is
 * read again only after a few seconds.
 */
export function TicketScanner({ event, locale }: TicketScannerProps) {
  const t = useTranslations('reservation.checkIn')
  const tc = useTranslations('reservation.common')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [open, setOpen] = useState(false)
  const [camera, setCamera] = useState<Camera>('off')
  const [found, setFound] = useState<CheckInRegistration | null>(null)
  const [message, setMessage] = useState<null | string>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  // What the reading loop sees without restarting the camera: whether a
  // ticket is on screen, and the last code read and when.
  const holding = useRef(false)
  const lastRead = useRef<null | { at: null | number; text: string }>(null)

  // How a read is handled, with this render's translators and locale.
  const onRead = useEffectEvent(async (text: string) => {
    const now = Date.now()
    const code = ticketCodeFromScan(text)
    const key = code ?? text
    if (lastRead.current?.text === key) {
      // A ticket just put away is timed from the first read after it.
      if (lastRead.current.at === null) {
        lastRead.current = { at: now, text: key }
        return
      }
      if (now - lastRead.current.at < SAME_TICKET_MS) return
    }
    lastRead.current = { at: now, text: key }
    if (!code) {
      setMessage(t('notATicket'))
      return
    }
    holding.current = true
    try {
      const outcome = await checkInRegistrationByCode(code, locale)
      if (!outcome.ok) {
        setMessage(refusal(outcome.refused, t('failed')))
        holding.current = false
        return
      }
      setMessage(null)
      setFound(outcome.result)
    } catch {
      setMessage(tc('unreachable'))
      holding.current = false
    }
  })

  useEffect(() => {
    if (!open) return
    let stopped = false
    let stream: MediaStream | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    const start = async () => {
      try {
        // The dialog mounts its content as it opens.
        let video = videoRef.current
        for (let wait = 0; !video && wait < 20; wait += 1) {
          await new Promise((resolve) => setTimeout(resolve, 50))
          video = videoRef.current
        }
        if (!video || !navigator.mediaDevices?.getUserMedia) {
          throw new Error('No camera to open.')
        }
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' } },
        })
        // Closed while the camera was being asked for: the cleanup has run.
        if (stopped) {
          for (const track of stream.getTracks()) track.stop()
          return
        }
        video.srcObject = stream
        await video.play()
        const read = await qrReader()
        if (stopped) return
        setCamera('on')
        const frame = async () => {
          if (stopped) return
          if (!holding.current && video.readyState >= 2) {
            const text = await read(video).catch(() => null)
            if (text && !stopped) await onRead(text)
          }
          // oxlint-disable-next-line react/immutability -- a flag for a later callback, reported by oxlint 1.91 only
          if (!stopped) timer = setTimeout(() => void frame(), FRAME_MS)
        }
        void frame()
      } catch {
        if (!stopped) setCamera('unavailable')
      }
    }
    void start()
    return () => {
      // oxlint-disable-next-line react/immutability -- a flag for a later callback, reported by oxlint 1.91 only
      stopped = true
      if (timer) clearTimeout(timer)
      for (const track of stream?.getTracks() ?? []) track.stop()
    }
  }, [open])

  const openChange = (next: boolean) => {
    setOpen(next)
    setCamera(next ? 'starting' : 'off')
    setMessage(null)
    setFound(null)
    holding.current = false
    lastRead.current = null
  }

  /** Returns to the camera; the ticket just shown is not read again at once. */
  const dismiss = () => {
    if (found) lastRead.current = { at: null, text: found.code }
    setFound(null)
    holding.current = false
  }

  const status =
    message ??
    (camera === 'on'
      ? t('scanHint')
      : camera === 'starting'
        ? t('cameraStarting')
        : camera === 'unavailable'
          ? t('cameraUnavailable')
          : null)

  return (
    <Dialog onOpenChange={openChange} open={open}>
      <DialogTrigger render={<Button size="sm" type="button" />}>
        {t('scanTickets')}
      </DialogTrigger>
      <DialogBody className="sm:max-w-md" closeLabel={t('closeScanner')}>
        <DialogHeader>
          <DialogTitle>{t('scanTickets')}</DialogTitle>
          <DialogDescription>{event.title}</DialogDescription>
        </DialogHeader>
        <div className="relative aspect-4/3 overflow-hidden rounded-md bg-black">
          <video
            aria-label={t('scanHint')}
            className="size-full object-cover"
            muted
            playsInline
            ref={videoRef}
          />
          {found ? (
            <div className="absolute inset-0 overflow-y-auto bg-background p-4">
              <TicketSheet
                autoFocus
                eventId={event.id}
                key={found.code}
                locale={locale}
                onCheckedIn={(names) => {
                  setMessage(t('checkedInNames', { names }))
                  dismiss()
                  startTransition(() => router.refresh())
                }}
                onDismiss={dismiss}
                registration={found}
              />
            </div>
          ) : null}
        </div>
        <p aria-live="polite" className="min-h-5 text-sm" role="status">
          {status}
        </p>
      </DialogBody>
    </Dialog>
  )
}
