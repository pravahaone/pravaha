'use client'

import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { REGEXP_ONLY_DIGITS } from 'input-otp'
import { useTranslations } from 'next-intl'

import { formatPhoneDisplay } from '@pravahaone/core/lib'
import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import {
  requestPhoneVerification,
  verifyPhone,
} from '@pravahaone/payload-profile/api'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import { DialogBody } from '@pravahaone/ui/components/feedback/dialog-body'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@pravahaone/ui/components/ui/dialog'
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@pravahaone/ui/components/ui/input-otp'
import { Label } from '@pravahaone/ui/components/ui/label'

/**
 * The dialog that verifies one phone number by the one-time code
 * `requestPhoneVerificationEndpoint` sends. `PhoneSection` mounts it once
 * and drives it by `number` (`null` is closed). It requests the code on
 * open, and offers "Send again" behind the server's cooldown, counted down
 * on the button.
 *
 * Three refusals are worded as they are: a 503 (text messages are not set
 * up), a 429 with `retryAfterMs` (the cooldown) and one without (the day's
 * codes are spent). Every other refusal (a wrong or expired code, too many
 * tries) is one sentence the server chooses, so the dialog does not tell
 * how many guesses remain.
 */
export const VerifyPhoneDialog = ({
  number,
  onOpenChange,
  onVerified,
}: {
  number: null | string
  onOpenChange: (open: boolean) => void
  onVerified: (result: { becamePrimary: boolean }) => void
}) => {
  const t = useTranslations('profile.phones')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const tDialog = useTranslations('profile.dialog')
  const [code, setCode] = useState('')
  const [retryAt, setRetryAt] = useState<null | number>(null)
  const [now, setNow] = useState(() => Date.now())
  const requestedFor = useRef<null | string>(null)

  const open = number !== null

  // Asks for a code for a number: sent, sent too recently (the refusal
  // says when the next may go), or not needed, the number being verified.
  const sendCode = useMutation({
    mutationFn: async (target: string) => {
      const sent = await requestPhoneVerification(target)
      if (!sent.ok) {
        // A code sent too recently carries the wait beside its key.
        const retryAfterMs = (
          sent.refused as null | {
            errors?: { data?: null | { retryAfterMs?: unknown } }[]
          }
        )?.errors?.[0]?.data?.retryAfterMs
        if (typeof retryAfterMs === 'number') {
          return { retryAfterMs, said: 'recent' } as const
        }
        throw new FormRefusal(
          refusal(sent.refused, t('verifyDialog.sendFailed')),
        )
      }
      if (sent.result?.alreadyVerified) return { said: 'already' } as const
      return { retryAfterMs: 60_000, said: 'sent' } as const
    },
    onSuccess: (outcome) => {
      if (outcome.said === 'already') {
        onVerified({ becamePrimary: false })
        return
      }
      // The clock the countdown reads moves to the same instant, or it
      // starts from whenever it last ticked.
      const at = Date.now()
      setNow(at)
      setRetryAt(at + outcome.retryAfterMs)
    },
  })

  // The code typed, checked; a refused one is cleared for the next try.
  const checkCode = useMutation({
    mutationFn: async (attempt: { code: string; number: string }) => {
      const verified = await verifyPhone(attempt.number, attempt.code)
      if (!verified.ok) {
        throw new FormRefusal(
          refusal(verified.refused, t('verifyDialog.invalid')),
        )
      }
      return Boolean(verified.result?.becamePrimary)
    },
    onError: (error) => {
      if (error instanceof FormRefusal) setCode('')
    },
    onSuccess: (becamePrimary) => onVerified({ becamePrimary }),
  })

  // A number cleared leaves nothing of the last one behind. Adjusted
  // during render as the number changes, not after it.
  const [shownFor, setShownFor] = useState<null | string>(null)
  if (number !== shownFor) {
    setShownFor(number)
    if (!number) {
      setCode('')
      setRetryAt(null)
    }
  }

  // Request on open, once per number. The ref (not state) is what stops a
  // strict-mode double-invocation from sending two codes.
  const { mutate: send } = sendCode
  const { reset: resetCheck } = checkCode
  useEffect(() => {
    if (!number) {
      requestedFor.current = null
      return
    }

    if (requestedFor.current === number) return
    requestedFor.current = number
    resetCheck()
    send(number)
  }, [number, resetCheck, send])

  const secondsLeft = retryAt
    ? Math.max(0, Math.ceil((retryAt - now) / 1000))
    : 0
  const counting = secondsLeft > 0

  // One-second tick while a cooldown is running, so the "Send again" button
  // can count down. Cleared once it reaches zero.
  useEffect(() => {
    if (!counting) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [counting])

  // What the dialog says is about the number it shows: a number shown
  // afresh is waiting on its code at once, and an answer dismissed by typing
  // leaves it free.
  const sending = open && (sendCode.variables === number || sendCode.isIdle)
  const checking = open && checkCode.variables?.number === number
  const busy = !sending || sendCode.isPending || checkCode.isPending
  const error = getFormErrorMessage(
    (checking ? checkCode.error : null) ?? (sending ? sendCode.error : null),
    t('unreachable'),
  )
  const said = sending ? sendCode.data?.said : undefined
  const notice =
    said === 'recent'
      ? t('verifyDialog.recent')
      : said === 'sent' && number
        ? t('verifyDialog.sent', { number: formatPhoneDisplay(number) })
        : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogBody closeLabel={tDialog('close')} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('verifyDialog.title')}</DialogTitle>
          <DialogDescription>
            {number
              ? t('verifyDialog.description', {
                  number: formatPhoneDisplay(number),
                })
              : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <FormStatus error={error} notice={notice} />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="verify-phone-code">{t('verifyDialog.code')}</Label>
            <InputOTP
              id="verify-phone-code"
              aria-invalid={error ? true : undefined}
              autoComplete="one-time-code"
              disabled={busy}
              maxLength={6}
              onChange={(value) => {
                setCode(value)
                if (checkCode.isError) checkCode.reset()
                if (sendCode.isError) sendCode.reset()
              }}
              pattern={REGEXP_ONLY_DIGITS}
              value={code}
            >
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <InputOTPSlot index={index} key={index} />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </div>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
          <Button
            disabled={busy || secondsLeft > 0 || !number}
            onClick={() => {
              if (!number) return
              checkCode.reset()
              sendCode.mutate(number)
            }}
            type="button"
            variant="ghost"
          >
            {secondsLeft > 0
              ? t('verifyDialog.againIn', { seconds: secondsLeft })
              : t('verifyDialog.again')}
          </Button>
          <Button
            disabled={busy || code.length !== 6}
            onClick={() => number && checkCode.mutate({ code, number })}
            type="button"
          >
            {t('verify')}
          </Button>
        </DialogFooter>
      </DialogBody>
    </Dialog>
  )
}
