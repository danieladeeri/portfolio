'use client'

import { useActionState } from 'react'

import { signIn } from '@/app/finance/actions'
import { ThemeToggle } from '@/components/theme-toggle'

export function SignIn() {
  const [message, action, pending] = useActionState(signIn, '')
  return (
    <>
      <form action={action} className="panel signin">
        <h1>Finance tracker</h1>
        <p>Use your CMS email and password.</p>
        <label>
          Email
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <p role="alert" className="neg">
          {message}
        </p>
        <button className="solid" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <ThemeToggle />
    </>
  )
}
