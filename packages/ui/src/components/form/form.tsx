'use client'

import {
  useId,
  type ComponentProps,
  type ReactNode,
  type SubmitEvent,
} from 'react'
import {
  createFormHook,
  createFormHookContexts,
  useSelector,
  type AnyFormApi,
} from '@tanstack/react-form'
import { cn } from 'cn'

import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Checkbox } from '@pravahaone/ui/components/ui/checkbox'
import {
  Field,
  FieldDescription,
  FieldLabel,
} from '@pravahaone/ui/components/ui/field'
import { Input } from '@pravahaone/ui/components/ui/input'
import {
  NativeSelect,
  NativeSelectOption,
} from '@pravahaone/ui/components/ui/native-select'
import { Textarea } from '@pravahaone/ui/components/ui/textarea'

const { fieldContext, formContext, useFieldContext, useFormContext } =
  createFormHookContexts()

/** A field's control `id`, its label, and the line under the control. */
type Labeled = { description?: ReactNode; id: string; label: ReactNode }

/** The props a field's control takes from the field, not from its caller. */
type Bound = 'id' | 'name' | 'onBlur' | 'onChange' | 'value'

const Described = ({ description }: { description?: ReactNode }) =>
  description ? <FieldDescription>{description}</FieldDescription> : null

/**
 * Returns `aria-invalid` for a field a validator named (`{ form, fields }`
 * from the form's `validators.onSubmit`): the form's message says why, once.
 */
const hasFieldErrors = (field: { state: { meta: { errors: unknown[] } } }) =>
  field.state.meta.errors.length > 0 ? true : undefined

/** A line of text: the kit's `Input`. */
const TextField = ({
  description,
  id,
  label,
  ...props
}: Labeled & Omit<ComponentProps<typeof Input>, Bound>) => {
  const field = useFieldContext<string>()
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        {...props}
        aria-invalid={hasFieldErrors(field)}
        id={id}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
        value={field.state.value}
      />
      <Described description={description} />
    </Field>
  )
}

/** Lines of text: the kit's `Textarea`. */
const TextareaField = ({
  description,
  id,
  label,
  ...props
}: Labeled & Omit<ComponentProps<typeof Textarea>, Bound>) => {
  const field = useFieldContext<string>()
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        {...props}
        aria-invalid={hasFieldErrors(field)}
        id={id}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
        value={field.state.value}
      />
      <Described description={description} />
    </Field>
  )
}

/**
 * One of a list, as the browser's own `select` shows it (the kit's
 * `NativeSelect`): a choice an assistive technology and a test both reach
 * by its label, with the `placeholder` as the empty first option.
 */
const SelectField = ({
  className,
  description,
  id,
  label,
  onValueChange,
  options,
  placeholder,
  ...props
}: Labeled &
  Omit<ComponentProps<typeof NativeSelect>, Bound | 'children'> & {
    /**
     * A function called after the field takes the new value, for a field
     * that clears another.
     */
    onValueChange?: (value: string) => void
    options: readonly { label: ReactNode; value: string }[]
    placeholder?: string
  }) => {
  const field = useFieldContext<string>()
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect
        {...props}
        aria-invalid={hasFieldErrors(field)}
        className={cn('w-full', className)}
        id={id}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={(event) => {
          field.handleChange(event.target.value)
          onValueChange?.(event.target.value)
        }}
        value={field.state.value}
      >
        {placeholder !== undefined ? (
          <NativeSelectOption value="">{placeholder}</NativeSelectOption>
        ) : null}
        {options.map((option) => (
          <NativeSelectOption key={option.value} value={option.value}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <Described description={description} />
    </Field>
  )
}

/** A box ticked or not (the kit's `Checkbox`), its label beside it. */
const CheckboxField = ({
  children,
  ...props
}: Omit<
  ComponentProps<typeof Checkbox>,
  Bound | 'checked' | 'onCheckedChange'
> & {
  /** The label: what ticking it says. */
  children: ReactNode
}) => {
  const field = useFieldContext<boolean>()
  const id = useId()
  return (
    <Field orientation="horizontal">
      <Checkbox
        {...props}
        aria-invalid={hasFieldErrors(field)}
        checked={field.state.value}
        id={id}
        name={field.name}
        onBlur={field.handleBlur}
        onCheckedChange={(checked) => field.handleChange(checked)}
      />
      <FieldLabel className="font-normal" htmlFor={id}>
        {children}
      </FieldLabel>
    </Field>
  )
}

/** Returns the text a form-level error map entry holds, whatever its shape. */
const getMessage = (error: unknown): null | string =>
  typeof error === 'string'
    ? error
    : error && typeof error === 'object' && 'form' in error
      ? getMessage((error as { form?: unknown }).form)
      : null

/**
 * The form's one message, in the kit's `FormStatus`: what its submit
 * validator refused, else what the server refused (`showFormError`), else the
 * `notice` a caller passes once a submit went through. One live region per
 * form, not one per field.
 */
const FormMessage = ({ notice }: { notice?: null | string }) => {
  const form = useFormContext()
  return (
    <form.Subscribe selector={(state) => state.errorMap}>
      {(errorMap) => (
        <FormStatus
          error={getMessage(errorMap.onSubmit) ?? getMessage(errorMap.onServer)}
          notice={notice}
        />
      )}
    </form.Subscribe>
  )
}

/** The submit button, disabled and showing `pendingLabel` while it runs. */
const SubmitButton = ({
  children,
  disabled,
  pendingLabel,
  ...props
}: Omit<ComponentProps<typeof Button>, 'type'> & {
  pendingLabel: ReactNode
}) => {
  const form = useFormContext()
  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(submitting) => (
        <Button {...props} disabled={disabled || submitting} type="submit">
          {submitting ? pendingLabel : children}
        </Button>
      )}
    </form.Subscribe>
  )
}

/**
 * The `<form>` element. The browser's own checks come first: a field's
 * `required`, `type` and range stop the submit there. Then a submit clears
 * what the server refused last time, calls `beforeSubmit` (a notice from
 * the last submit goes), and runs the form's validators, then its
 * `onSubmit`. It posts unless told otherwise: sent by the browser before
 * the page hydrates, its values stay out of the address.
 */
const FormRoot = ({
  beforeSubmit,
  ...props
}: Omit<ComponentProps<'form'>, 'onSubmit'> & {
  beforeSubmit?: () => void
}) => {
  const form = useFormContext()
  return (
    <form
      method="post"
      {...props}
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        event.stopPropagation()
        form.setErrorMap({ onServer: undefined })
        beforeSubmit?.()
        void form.handleSubmit()
      }}
    />
  )
}

const pravahaForm = createFormHook({
  fieldComponents: { CheckboxField, SelectField, TextareaField, TextField },
  fieldContext,
  formComponents: { FormMessage, FormRoot, SubmitButton },
  formContext,
})

/**
 * Returns a form of several inputs and one submit: TanStack Form, which
 * better-auth-ui's screens already load, with the kit's `Field`.
 * `form.AppForm` goes around the form, `form.FormRoot` is the `<form>`,
 * `form.AppField` each input with a field component (`TextField`,
 * `TextareaField`, `SelectField`, `CheckboxField`), or `form.Field` for a
 * composite of the module's own, and `form.FormMessage` and
 * `form.SubmitButton` end it. A refusal from the server is `showFormError`; a
 * check across fields is the form's `validators.onSubmit`, returning the
 * message.
 */
export const usePravahaForm = pravahaForm.useAppForm

/** Creates a group of fields that two forms share, each under one key. */
export const withFieldGroup = pravahaForm.withFieldGroup

/** Shows the server's refusal as the form's message, until the next submit. */
export const showFormError = (form: AnyFormApi, message: string): void => {
  form.setErrorMap({ onServer: message })
}

/** Returns a form's current values, for fields that depend on each other. */
export const useFormValues = <Form extends AnyFormApi>(
  form: Form,
): Form['state']['values'] =>
  useSelector(form.store, (state: Form['state']) => state.values)
