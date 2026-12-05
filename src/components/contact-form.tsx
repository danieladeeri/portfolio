'use client'

import { useActionState } from 'react'

import { sendMessage, type FormState } from '@/app/actions'

import { Icon } from './icon'

const initial: FormState = { status: 'idle', message: '' }

export function ContactForm() {
  const [state, action, pending] = useActionState(sendMessage, initial)

  if (state.status === 'success') {
    return (
      <p role="status" className="t-17 mx-auto w-full max-w-[360px] rounded-[20px] bg-surface px-6 py-8 text-center">
        {state.message}
      </p>
    )
  }

  return (
    <form action={action} className="mx-auto flex w-full max-w-[360px] flex-col gap-1.5 md:gap-2.5">
      <label className="field">
        <span className="sr-only">Name</span>
        <Icon name="user" size={16} className="field-icon" />
        <input name="name" type="text" placeholder="Name" autoComplete="name" required maxLength={120} />
      </label>
      <label className="field">
        <span className="sr-only">Email</span>
        <Icon name="at" size={16} className="field-icon" />
        <input name="email" type="email" placeholder="Email" autoComplete="email" required maxLength={200} />
      </label>
      <label className="field field-textarea">
        <span className="sr-only">Your message</span>
        <Icon name="pencil" size={16} className="field-icon" />
        <textarea name="enquiry" placeholder="Your text here" required minLength={5} maxLength={5000} />
      </label>
      <input className="hp" type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden />
      <button type="submit" className="btn btn-dark t-17 w-full justify-center" disabled={pending}>
        {pending ? 'Sending…' : 'Send message'}
      </button>
      <p role="alert" aria-live="polite" className="t-14 text-center text-[#b42318] empty:hidden">
        {state.status === 'error' ? state.message : ''}
      </p>
    </form>
  )
}
