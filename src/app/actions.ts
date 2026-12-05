'use server'

import { site } from '@/lib/site'

export type FormState = { status: 'idle' | 'success' | 'error'; message: string }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const RESEND = 'https://api.resend.com'

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? '').trim().slice(0, max)

async function resend(path: string, body?: unknown): Promise<boolean> {
  const key = process.env.RESEND_API_KEY
  if (!key) {
    // No email service configured yet: keep local development usable, fail honestly in production.
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[forms] RESEND_API_KEY is not set, skipped ${path}:`, body)
      return true
    }
    return false
  }
  const res = await fetch(`${RESEND}${path}`, {
    method: 'POST',
    // Resend turns away requests that don't say what is calling
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'User-Agent': 'portfolio-forms/1.0' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) console.error(`[forms] Resend ${path} failed: ${res.status} ${await res.text()}`)
  return res.ok
}

const from = () => process.env.CONTACT_FROM_EMAIL || `${site.name} Portfolio <onboarding@resend.dev>`
const to = () => process.env.CONTACT_TO_EMAIL || site.email
const fallback = `Something went wrong on my side. Please email ${site.email} directly.`

/** Contact form: emails the enquiry to the site owner. */
export async function sendMessage(_previous: FormState, form: FormData): Promise<FormState> {
  if (text(form, 'company', 200)) return { status: 'success', message: 'Thanks! Your message is on its way.' } // bot trap

  const name = text(form, 'name', 120)
  const email = text(form, 'email', 200)
  const enquiry = text(form, 'enquiry', 5000)

  if (!name) return { status: 'error', message: 'Please add your name.' }
  if (!EMAIL.test(email)) return { status: 'error', message: 'Please enter a valid email address.' }
  if (enquiry.length < 5) return { status: 'error', message: 'Please write a short message.' }

  const sent = await resend('/emails', {
    from: from(),
    to: [to()],
    reply_to: email,
    subject: `New enquiry from ${name}`,
    text: `${enquiry}\n\n${name}\n${email}`,
    html: `<p style="white-space:pre-wrap">${escapeHtml(enquiry)}</p><p>${escapeHtml(name)}<br><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p>`,
  })
  return sent
    ? { status: 'success', message: 'Thanks! Your message is on its way. I’ll reply within 6 hours.' }
    : { status: 'error', message: fallback }
}

/** Saves the address as a Resend contact on the newsletter list (a "segment"). */
async function addToList(email: string, segment: string): Promise<boolean> {
  if (await resend('/contacts', { email, unsubscribed: false, segments: [{ id: segment }] })) return true
  // Someone who is already a contact can't be created again: just make sure they are on the list.
  return resend(`/contacts/${encodeURIComponent(email)}/segments/${segment}`)
}

/**
 * Newsletter: adds the address to the list in Resend. If there is no list, or
 * saving to it fails, the address is emailed to the owner so it is never lost.
 */
export async function subscribe(_previous: FormState, form: FormData): Promise<FormState> {
  if (text(form, 'company', 200)) return { status: 'success', message: 'You’re in. Thanks for subscribing!' } // bot trap

  const email = text(form, 'email', 200)
  if (!EMAIL.test(email)) return { status: 'error', message: 'Please enter a valid email address.' }

  // RESEND_AUDIENCE_ID is the name this setting had before Resend renamed audiences to segments
  const segment = process.env.RESEND_SEGMENT_ID || process.env.RESEND_AUDIENCE_ID
  const saved =
    (segment ? await addToList(email, segment) : false) ||
    (await resend('/emails', {
      from: from(),
      to: [to()],
      subject: 'New newsletter subscriber',
      text: `${email} subscribed to the newsletter on ${site.name}'s portfolio.`,
    }))
  return saved
    ? { status: 'success', message: 'You’re in. Thanks for subscribing!' }
    : { status: 'error', message: fallback }
}
