'use client'

import { useActionState } from 'react'

import { subscribe, type FormState } from '@/app/actions'
import { copy } from '@/lib/site'

import { Icon } from './icon'

const initial: FormState = { status: 'idle', message: '' }

export function Newsletter() {
  const [state, action, pending] = useActionState(subscribe, initial)

  return (
    <section className="column mt-[80px] text-center md:mt-[100px]" aria-labelledby="newsletter-title">
      <h2 id="newsletter-title" className="t-50">
        Stay in the Loop!
      </h2>
      <p className="t-17 mx-auto mt-2.5 max-w-[425px] text-balance text-muted">{copy.newsletterIntro}</p>

      <div className="mt-[34px] flex flex-col items-center md:mt-[50px]">
        {state.status === 'success' ? (
          <p role="status" className="t-17 flex h-[68px] items-center rounded-full bg-surface px-8">
            {state.message}
          </p>
        ) : (
          <form action={action} className="newsletter">
            <label>
              <span className="sr-only">Email address</span>
              <Icon name="at" size={20} className="newsletter-icon" />
              <input name="email" type="email" placeholder="Enter your Email" autoComplete="email" required maxLength={200} />
            </label>
            <input className="hp" type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden />
            <button type="submit" aria-label="Subscribe" disabled={pending}>
              <Icon name="arrowUpRight" size={10} />
            </button>
          </form>
        )}
        <p className="t-13 mt-[22px] min-h-4 text-muted" aria-live="polite">
          {state.status === 'error' ? <span className="text-[#b42318]">{state.message}</span> : 'Unsubscribe at any time.'}
        </p>
      </div>
    </section>
  )
}
