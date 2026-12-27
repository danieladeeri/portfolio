'use client'

/* eslint-disable @next/next/no-img-element -- small local SVGs inside a scaled demo canvas */

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from 'react'

import { geist, geistMono, serif } from './fonts'
import { Button, DoneArt, GRADIENT, Heading, Icon, MetalEdge, SILVER_LINE, SlotMeter, StatusChange, StatusTag, TeloaRoot, WORKSPACE, type StatArt, type StatusKey } from './teloa-ui'

/*
 * Teloa's website and client app in a narrow window (480×668), laid out as the
 * real pages are below 640px: the same bars, spacing, words and order. The
 * website's root is 16px; the app's is 14.4px (see TeloaRoot).
 */

export const SCREEN_W = 480
export const SCREEN_H = 668

export type TeloaPhoneScreen = 'site' | 'cal' | 'register' | 'dashboard' | 'request' | 'submitted' | 'quote' | 'awaiting' | 'pay' | 'paid' | 'replay'

const EASE = [0.22, 1, 0.36, 1] as const
const LOGO = '/demos/teloa/teloa-logo-white.svg'
const PROJECT = 'AI audio visualizer app'

// ---------- session replay ----------

/** On inside a replay: every word turns to stars except form labels and tabs, and pictures to grey. */
const Stars = createContext(false)

function Tx({ children }: { children: string }) {
  return <>{useContext(Stars) ? children.replace(/\S/g, '*') : children}</>
}

// ---------- shared parts ----------

/** A page that is longer than the window: it opens at the top, then scrolls to its end. */
function ScrollToEnd({ height, delay = 450, className = '', children }: { height: number; delay?: number; className?: string; children: ReactNode }) {
  const reduce = useReducedMotion()
  const [down, setDown] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setDown(true), delay)
    return () => clearTimeout(t)
  }, [delay])
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ height }}>
      <div className="absolute inset-x-0 top-0" style={{ transform: down || reduce ? `translateY(calc(-100% + ${height}px))` : 'translateY(calc(0% + 0px))', transition: reduce ? undefined : 'transform .85s cubic-bezier(.45,0,.15,1)' }}>
        {children}
      </div>
    </div>
  )
}

const square = 'inline-flex size-9 shrink-0 items-center justify-center'

/** The app's top bar on a phone: menu, page name, Ask Teloa, new request, account. */
function TopBar({ page }: { page: string }) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-[#373737] bg-[#141414] px-3">
      <span className={`${square} border border-[#373737] bg-[#0E0E0E]`}>
        <Icon name="panelLeft" className="opacity-60" />
      </span>
      <span className="ms-0.5 truncate text-sm font-medium">{page}</span>
      <span className="ms-auto flex items-center gap-2">
        <span className="relative inline-flex h-9 items-center border bg-[#0E0E0E] px-3 text-xs font-medium whitespace-nowrap" style={{ borderImage: `${SILVER_LINE} 1` }}>
          Ask Teloa
          <MetalEdge />
        </span>
        <span className={`${square} text-[#181818]`} style={{ backgroundImage: GRADIENT }}>
          <Icon name="plus" />
        </span>
        <span className={`${square} border border-[#373737] bg-[#181818] text-[11px] font-medium`}>{WORKSPACE.user.initials}</span>
      </span>
    </header>
  )
}

const small = 'text-[10px] font-medium tracking-[0.04em] text-[#F5F3F0]/45 uppercase'

/** The dim behind a window, and the window growing in over it. */
function Over({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion()
  return (
    <motion.div className="absolute inset-0 z-20 flex items-center justify-center" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[4px]" />
      <motion.div className="relative w-[451px]" initial={reduce ? false : { scale: 0.95 }} animate={{ scale: 1 }} transition={{ duration: 0.2, ease: EASE }}>
        {children}
      </motion.div>
    </motion.div>
  )
}

// ---------- teloa.xyz ----------

const WHO = [
  ['For', 'Startups', 'startups', '167 243 192'],
  ['Growing', 'companies', 'growing', '167 216 243'],
  ['Scaled', 'companies', 'scaled', '201 184 245'],
] as const

const siteButton: CSSProperties = { height: 38, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '0 16px', border: '1px solid #D3D3D3', fontSize: 14, fontWeight: 500, color: '#181818' }

function Site() {
  return (
    <div className={`${geistMono.className} absolute inset-0 bg-[#0E0E0E] text-[#F5F3F0]`} style={{ letterSpacing: '-0.03em' }}>
      <div className="absolute inset-y-0 border-x border-[#373737]" style={{ left: 16, right: 16 }}>
        <div className="absolute inset-x-0 border-b border-[#373737]" style={{ top: 78, height: 51, backgroundImage: 'repeating-linear-gradient(to right, transparent 0 7px, #2a2a2a 7px 8px)' }} />
        <div className="absolute inset-x-0 flex flex-col items-center border-b border-[#373737] text-center" style={{ top: 129, height: 217, paddingTop: 22 }}>
          <span style={{ fontFamily: serif.style.fontFamily, fontSize: 39, lineHeight: '39px', letterSpacing: '-0.03em', backgroundImage: GRADIENT, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>Who it’s for</span>
          <p className="text-balance text-[#F5F3F0]/70" style={{ marginTop: 20, width: 300, fontSize: 14, lineHeight: '17.5px' }}>
            Quality, clarity and speed, without the overhead. If that’s what you need, this is for you.
          </p>
          <span style={{ ...siteButton, marginTop: 24, backgroundImage: GRADIENT }}>Book a call</span>
        </div>
        <div className="absolute" style={{ left: 16, right: 16, top: 362, display: 'grid', gap: 8 }}>
          {WHO.map(([a, b, art, glow]) => (
            <div key={art} className="relative overflow-hidden border border-[#373737] bg-[#141414]" style={{ height: 107, backgroundImage: `radial-gradient(200px circle at 100% 100%, rgb(${glow} / 0.07), rgb(${glow} / 0.02) 100px, transparent 200px)` }}>
              <p className="text-white" style={{ padding: '16px 16px 0', fontSize: 15, lineHeight: '18px', fontWeight: 500 }}>
                {a}
                <br />
                {b}
              </p>
              <img src={`/demos/teloa/who-${art}.svg`} alt="" className="absolute right-0 bottom-0" style={{ width: 140, height: 81 }} />
            </div>
          ))}
        </div>
      </div>
      <div className="absolute inset-x-0 top-0 flex items-center border-b border-[#373737] bg-[#181818]" style={{ height: 78, padding: '0 18px 0 20px' }}>
        <img src={LOGO} alt="Teloa" style={{ height: 24 }} />
        <span className="relative ms-auto" style={{ ...siteButton, marginRight: 28, borderColor: 'rgba(255,255,255,.7)', backgroundImage: 'linear-gradient(102deg, #f3f4f6 0%, #ffffff 26%, #c9d3df 44%, #ffffff 58%, #eef1f5 78%, #b9c4d1 100%)' }}>
          Work with Teloa
        </span>
        <span className="grid" style={{ gap: 10 }}>
          <i className="block bg-white" style={{ width: 24, height: 2 }} />
          <i className="block bg-white" style={{ width: 24, height: 2 }} />
        </span>
      </div>
      <span className="absolute flex items-center border border-[#262626] bg-[#11130F]/85 backdrop-blur-[6px]" style={{ left: 16, bottom: 24, height: 42, padding: '0 12px', gap: 10, fontSize: 12, fontWeight: 500 }}>
        Chat with us
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeOpacity=".7" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 21l1.4-5A9.2 9.2 0 1 1 8 19.6L3 21z" />
          <path d="M8.8 8.2c-.6 3.4 3.600 7.400 6.900 6.900l.6-1.800-2-1-1 .9c-1.100-.5-2-1.400-2.500-2.500l.9-1-1-2-1.900.5z" fill="currentColor" fillOpacity=".7" stroke="none" />
        </svg>
      </span>
    </div>
  )
}

/** The booking window the button opens (Cal.com's, in its dark theme), January 2027 with Monday the 4th as today. */
function Booking() {
  const reduce = useReducedMotion()
  const cells = Array.from({ length: 28 }, (_, i) => i - 4)
  return (
    <>
      <Site />
      <motion.div className="absolute inset-0 bg-black/80" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} />
      <span className="absolute text-white" style={{ right: 20, top: 24 }}>
        <Icon name="x" size={22} />
      </span>
      <motion.div className={`${geist.className} absolute inset-x-0 bottom-0 overflow-hidden bg-[#171717] text-[#D6D6D6]`} style={{ top: 70, borderRadius: '8px 8px 0 0', padding: 16 }} initial={reduce ? false : { y: 26, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.35, ease: EASE }}>
        <span className="grid place-items-center rounded-full bg-[#0B0B0B]" style={{ width: 40, height: 40 }}>
          <svg viewBox="0 0 96 74" width="25" aria-hidden="true" fill="#fff">
            <path d="M12 4H78V10H72V16H66V22H0V16H6V10H12ZM54 28H96V34H90V40H84V46H42V40H48V34H54ZM12 52H90V58H84V64H78V70H0V64H6V58H12Z" />
          </svg>
        </span>
        <p className="text-[#8A8A8A]" style={{ marginTop: 10, fontSize: 16, lineHeight: '20px', fontWeight: 500 }}>Teloa</p>
        <p style={{ marginTop: 10, fontSize: 20, lineHeight: '24px', fontWeight: 600 }}>Intro call with Teloa</p>
        <p style={{ marginTop: 6, fontSize: 14, lineHeight: '20px' }}>Tell us what you need designed or built, and we&rsquo;ll point you to the right plan or a custom project.</p>
        <div className="flex items-center" style={{ marginTop: 10, gap: 9, fontSize: 16, fontWeight: 500 }}>
          <Icon name="clock" size={17} className="text-[#A3A3A3]" />
          <span className="flex rounded-[9px] bg-[#1F1F1F]" style={{ padding: 2 }}>
            {['15', '30', '45'].map((m, i) => (
              <span key={m} className={`grid place-items-center rounded-[7px] ${i ? 'text-[#6E6E6E]' : 'bg-[#343434] text-white'}`} style={{ width: 37, height: 30 }}>{m}</span>
            ))}
          </span>
          <span className="text-[#8A8A8A]">min</span>
        </div>
        <div className="flex items-center" style={{ marginTop: 10, gap: 10, fontSize: 16, lineHeight: '20px' }}>
          <svg width="16" height="13" viewBox="0 0 16 13" aria-hidden="true">
            <path d="M0 3.500 3.500 0v3.500z" fill="#EA4335" />
            <path d="M3.500 0H10a1.200 1.200 0 0 1 1.200 1.200V5H8V3.500H3.500z" fill="#FBBC04" />
            <path d="M0 3.500h3.500v6H0z" fill="#4285F4" />
            <path d="M0 9.500h8V8h3.200v3.800A1.200 1.200 0 0 1 10 13H1.200A1.200 1.200 0 0 1 0 11.800z" fill="#34A853" />
            <path d="M11.200 5 15 1.900c.4-.3 1-.1 1 .5v8.200c0 .6-.6.8-1 .5L11.200 8z" fill="#00832D" />
          </svg>
          Google Meet
        </div>
        <div className="flex items-baseline" style={{ marginTop: 26, padding: '0 4px', gap: 5, fontSize: 16, fontWeight: 600 }}>
          <span className="text-white">January</span>
          <span className="text-[#8A8A8A]" style={{ fontWeight: 500 }}>2027</span>
          <span className="ms-auto flex self-center" style={{ gap: 20 }}>
            <Icon name="chevronLeft" size={16} className="text-[#4A4A4A]" />
            <Icon name="chevronRight" size={16} />
          </span>
        </div>
        <div className="grid grid-cols-7 border-y border-[#262626] text-center text-white" style={{ marginTop: 10, padding: '13px 0', fontSize: 12, lineHeight: '16px', letterSpacing: '0.08em', fontWeight: 500 }}>
          {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="grid grid-cols-7" style={{ marginTop: 6, gap: 4 }}>
          {cells.map((d, i) => {
            const open = d > 4 && i % 7 !== 0 && i % 7 !== 6
            const first = d === 5
            return (
              <span key={d} className={`relative grid place-items-center rounded-[7px] ${d < 1 ? 'text-transparent' : first ? 'bg-[#FAFAFA] text-[#171717]' : open ? 'bg-[#404040] text-white' : 'text-[#A3A3A3]'}`} style={{ height: 56, fontSize: 14, fontWeight: open ? 500 : 400 }}>
                {d}
                {d === 4 ? <i className="absolute rounded-full bg-white" style={{ width: 5, height: 5, bottom: 12 }} /> : null}
              </span>
            )
          })}
        </div>
      </motion.div>
    </>
  )
}

// ---------- app.teloa.xyz: sign-up ----------

const USE_CASES = [
  ['Marketing', 'Best for ongoing marketing and brand design needs.'],
  ['Product', 'Focused on product, UX, and interface design.'],
  ['Full-stack', 'Comprehensive for both marketing and product design'],
  ['Custom', 'Bespoke design or development work, scoped and quoted per project.'],
] as const

const authBox = 'flex h-12 items-center justify-between border border-[#373737] px-4 text-base'

const AuthBand = () => <div className="h-12 shrink-0 border-y border-[#373737]" style={{ backgroundImage: 'repeating-linear-gradient(to right, transparent 0 7px, #2a2a2a 7px 8px)' }} />

function Register() {
  return (
    <TeloaRoot width={SCREEN_W} height={SCREEN_H} className="flex flex-col">
      <div className="flex shrink-0 items-center border-b border-[#373737] bg-[#181818] px-5 py-4">
        <img src={LOGO} alt="Teloa" style={{ width: 104 }} />
      </div>
      <AuthBand />
      <div className="mx-4 border-x border-[#373737] bg-[#181818]">
        <ScrollToEnd height={522} delay={600}>
          <div className="space-y-6 px-5 py-8 text-[#F5F3EF]">
            <div className="flex gap-1">
              {[1, 2, 3].map((n) => (
                <i key={n} className="h-0.5 flex-1 bg-[#F5F3EF]" />
              ))}
            </div>
            <div className="space-y-2.5">
              <Heading size={34}>Set up your workspace</Heading>
              <p className="text-sm/[21px] text-[#F5F3EF]/65">Tell us a little about how you’ll use Teloa.</p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-base">
              <p className="col-span-2">I’m setting up</p>
              <span className="border border-[#373737] py-3 text-center text-xs/tight font-medium text-white">as an individual</span>
              <span className="border border-[#373737] py-3 text-center text-xs/tight font-medium text-[#181818]" style={{ backgroundImage: GRADIENT }}>for a company</span>
            </div>
            <div className="grid gap-2">
              <p className="text-sm/none font-medium">Company name</p>
              <span className={authBox}>{WORKSPACE.brand}</span>
            </div>
            <div className="grid gap-2">
              <p className="text-sm/none font-medium">Company size</p>
              <span className={authBox}>
                6-10 employees
                <Icon name="chevronDown" className="opacity-50" />
              </span>
            </div>
            <div className="grid gap-4">
              {USE_CASES.map(([title, note]) => {
                const on = title === 'Full-stack'
                return (
                  <span key={title} className="relative block border border-[#373737] p-4">
                    <span className="mb-1 block text-xs/tight font-medium">{title}</span>
                    <span className="block text-[10px]/tight text-white/65">{note}</span>
                    <span className={`absolute end-4 top-4 grid size-3.5 place-items-center rounded-full border ${on ? 'border-[#F5F3F0]' : 'border-[#767676]'}`}>{on ? <i className="size-2 rounded-full bg-[#F5F3F0]" /> : null}</span>
                  </span>
                )
              })}
            </div>
            <div className="grid gap-2">
              <p className="text-sm/none font-medium">Region &amp; country</p>
              <span className={authBox}>
                <span className="flex items-center gap-2.5">
                  <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden="true">
                    <path d="M0 0h18v12H0z" fill="#fff" />
                    <path d="M0 0h6v12H0zM12 0h6v12h-6z" fill="#008751" />
                  </svg>
                  Nigeria
                </span>
                <Icon name="chevronDown" className="opacity-50" />
              </span>
            </div>
            <span className="mt-3 flex h-12 items-center justify-center text-[15px] font-medium text-[#181818]" style={{ backgroundImage: GRADIENT }}>Continue</span>
          </div>
        </ScrollToEnd>
      </div>
      <AuthBand />
    </TeloaRoot>
  )
}

// ---------- app.teloa.xyz: the dashboard ----------

const label = 'text-[11px]/4 font-medium tracking-[0.06em] text-[#F5F3F0]/50 uppercase'

function Dashboard({ sent = false }: { sent?: boolean }) {
  const cells: [string, number, StatArt][] = [
    ['Custom requests', 0, 'custom'],
    ['In progress', 0, 'in-progress'],
    ['Timeline pending', sent ? 1 : 0, 'timeline-pending'],
    ['In review', 0, 'in-review'],
  ]
  return (
    <TeloaRoot width={SCREEN_W} height={SCREEN_H} className="flex flex-col">
      <TopBar page="Dashboard" />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-4 pb-0">
        <div className="grid gap-1">
          <p className="text-[22px]/[28px] font-medium tracking-[-0.07em]">{WORKSPACE.greeting}</p>
          <p className="text-xs text-[#F5F3F0]/50">Monday, Jan 4</p>
        </div>
        <section className="grid shrink-0 grid-cols-2 gap-px border border-[#373737] bg-[#373737]">
          <div className="relative col-span-2 flex min-h-[104px] flex-col gap-2.5 overflow-hidden bg-[#141414] p-4">
            <p className="flex items-center gap-2">
              <span className={label}>Active requests</span>
              <span className="border border-[#373737] bg-white/5 px-1.5 text-[10px]/[13px] font-medium tracking-[0.04em] text-[#F5F3F0]/70">PLAN</span>
            </p>
            <div className="relative z-10 space-y-2">
              <p className="text-[40px]/[44px] font-medium">{sent ? 1 : 0}/2</p>
              <SlotMeter used={sent ? 1 : 0} size="phone" />
            </div>
            <img src="/demos/teloa/stat-active.svg" alt="" className="absolute right-[-3px] bottom-[3px] h-[52px] w-[99px]" />
          </div>
          {cells.map(([name, n, art]) => (
            <div key={name} className="relative flex min-h-[104px] flex-col gap-2.5 overflow-hidden bg-[#141414] p-4">
              <p className={label}>{name}</p>
              <p className="relative z-10 text-[40px]/[44px] font-medium">{n}</p>
              <img src={`/demos/teloa/stat-${art}.svg`} alt="" className="absolute right-0 bottom-0 h-[58px] w-[81px]" />
            </div>
          ))}
        </section>
        <section className="flex min-h-0 flex-1 flex-col border border-b-0 border-[#373737]">
          <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#373737] px-4">
            <p className="flex items-center gap-2.5 text-[11px] font-medium">
              <span className="tracking-[0.06em] text-[#F5F3F0]/50 uppercase">Requests</span>
              <span className="text-[#F5F3F0]/35">{sent ? 1 : 0}</span>
            </p>
            <span className="flex gap-2 text-[#F5F3F0]/60">
              <span className="inline-flex size-8 items-center justify-center border border-[#373737]">
                <Icon name="search" />
              </span>
              <span className="inline-flex size-8 items-center justify-center border border-[#373737]">
                <Icon name="filter" />
              </span>
            </span>
          </header>
          {sent ? (
            <div className="flex min-h-16 items-center gap-3 border-b border-[#262626] py-3 ps-4 pe-3">
              <span className="grid min-w-0 flex-1 gap-1">
                <span className="truncate text-[13px] text-[#F5F3F0]/90">Spring launch page</span>
                <span className="truncate text-[11px] text-[#F5F3F0]/45">Product · Jan 4, 2027</span>
              </span>
              <StatusTag status="timeline_pending" />
              <Icon name="chevronRight" size={13} className="text-[#F5F3F0]/40" />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1 px-6 pt-1 text-center">
              <img src="/demos/teloa/requests-empty.svg" alt="" className="h-[112px] w-[176px]" />
              <p className="text-[13px] font-medium">No requests yet</p>
            </div>
          )}
        </section>
      </div>
    </TeloaRoot>
  )
}

// ---------- app.teloa.xyz: create a new request ----------

function Choice({ title, note, checked }: { title: string; note: string; checked?: boolean }) {
  return (
    <span className={`flex items-center justify-between gap-[8px] border px-[12px] py-[11px] ${checked ? 'border-[#F5F3F0]/45 bg-[#262626] text-[#F5F3F0]' : 'border-[#2E2E2E] bg-[#141414] text-[#F5F3F0]/80'}`}>
      <span className="grid gap-[4px]">
        <span className="text-[14px]/[18px] font-medium">{title}</span>
        <span className="text-[11px]/[14px] text-[#F5F3F0]/60">{note}</span>
      </span>
      <span className="grid size-[16px] shrink-0 place-items-center border border-[#F5F3F0]/30">{checked ? <i className="size-[8px] bg-[#F5F3F0]" /> : null}</span>
    </span>
  )
}

/** A field in the create window: its label stays readable in a replay, the rest doesn't. */
function Field({ name, hint, value, chevron, strong }: { name: string; hint: string; value: string; chevron?: boolean; strong?: boolean }) {
  return (
    <div className="grid gap-2">
      <p className="text-xs/4 font-medium">{name}</p>
      <p className="text-[11px]/4 text-[#F5F3F0]/50">
        <Tx>{hint}</Tx>
      </p>
      <span className={`flex h-11 items-center justify-between border border-[#2A2A2A] bg-[#141414] px-3 ${chevron ? 'text-xs' : 'text-base'} ${strong ? 'font-medium' : ''}`}>
        <Tx>{value}</Tx>
        {chevron ? <Icon name="chevronDown" className="opacity-50" /> : null}
      </span>
    </div>
  )
}

/** On a phone the create window fills the screen, with Proceed across the bottom. */
function CreateRequest() {
  const masked = useContext(Stars)
  return (
    <TeloaRoot width={SCREEN_W} height={SCREEN_H} className="flex flex-col">
      <header className="flex h-[56px] shrink-0 items-center justify-between border-b border-[#2A2A2A] bg-[#141414] ps-4 pe-3">
        <p className="text-[14px]/[18px] font-medium">
          <Tx>Create a new request</Tx>
        </p>
        <span className="inline-flex h-9 items-center border border-[#2A2A2A] px-4 text-xs font-medium">
          <Tx>Close</Tx>
        </span>
      </header>
      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="border-b border-[#2A2A2A] px-4 py-4">
          <p className="mb-2.5 text-xs/4 font-medium">
            <Tx>What kind of request is this?</Tx>
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Choice title="Plan request" note="In your plan" checked />
            <Choice title="Custom project" note="Quoted separately" />
          </div>
        </div>
        <div className="space-y-4 px-4 py-5">
          <Field name="Request title *" hint="A short, clear name for this request." value="Spring launch page" />
          <Field name="Activity type *" hint="Pick the activity that best fits. It helps us plan scope and delivery." value="Landing Page Design" chevron strong />
          <Field name="Proposed timeline" hint="Your preferred delivery date. We'll confirm it or suggest another." value="Jan 12, 2027" chevron />
          <div>
            <p className="mb-4 text-xs/4 font-medium">
              <Tx>Brand details</Tx>
            </p>
            <div className="divide-y divide-[#212121] border border-[#2A2A2A]">
              {[
                ['Brand name', WORKSPACE.brand],
                ['Brand guidelines', 'Link to brand guidelines'],
                ['Figma file', 'Link to the Figma file'],
              ].map(([name, value], i) => (
                <div key={name} className="grid h-11 grid-cols-[140px_minmax(0,1fr)]">
                  <span className="flex items-center border-e border-[#212121] bg-[#141414] px-3 text-[11px]/[14px] font-medium text-[#F5F3F0]/70">{name}</span>
                  <span className={`flex items-center px-3 text-base ${i ? 'text-[#F5F3F0]/40' : ''}`}>{i && masked ? null : <Tx>{value}</Tx>}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <footer className="shrink-0 border-t border-[#2A2A2A] bg-[#141414] px-4 pt-[12px] pb-4">
        <span data-target="proceed" className="flex h-12 items-center justify-center text-xs font-medium text-[#181818]" style={{ backgroundImage: GRADIENT }}>
          <Tx>Proceed</Tx>
        </span>
        <p className="mt-3 text-[11px]/[14px] text-[#F5F3F0]/50">
          <Tx>Having issues? Email</Tx> <span className="text-[#F5F3F0]/70 underline underline-offset-2"><Tx>support@teloa.xyz</Tx></span> <Tx>or</Tx> <span className="text-[#F5F3F0]/70 underline underline-offset-2"><Tx>chat with us</Tx></span>
          <Tx>.</Tx>
        </p>
      </footer>
    </TeloaRoot>
  )
}

function Submitted() {
  return (
    <TeloaRoot width={SCREEN_W} height={SCREEN_H}>
      <Dashboard sent />
      <Over>
        <div className="border border-[#2A2A2A] bg-[#0E0E0E]">
          <header className="flex h-[56px] items-center justify-between border-b border-[#2A2A2A] bg-[#141414] ps-4 pe-3">
            <p className="text-[14px]/[18px] font-medium">Create a new request</p>
            <span className="inline-flex h-9 items-center border border-[#2A2A2A] px-4 text-xs font-medium">Close</span>
          </header>
          <div className="space-y-8 px-5 pt-10 pb-12 text-center">
            <div className="flex justify-center">
              <DoneArt />
            </div>
            <div className="space-y-3">
              <p className="text-xl tracking-[-0.62px]">Request submitted successfully</p>
              <p className="text-[15px]/[22px] text-balance text-[#F5F3EF]/70">We’re reviewing it now. We’ll message you here with any questions, and the status changes as the work moves along.</p>
            </div>
            <div className="flex justify-center">
              <Button variant="primary" size="lg">Create a new request</Button>
            </div>
          </div>
        </div>
      </Over>
    </TeloaRoot>
  )
}

// ---------- app.teloa.xyz: the custom request ----------

function Step({ title, aside, children }: { title: string; aside: string; children: ReactNode }) {
  return (
    <div className="grid gap-3 border-b border-[#262626] px-4 py-3.5">
      <div className="flex items-center justify-between">
        <p className={small}>{title}</p>
        <span className="text-[11px] text-[#F5F3F0]/45">{aside}</span>
      </div>
      {children}
    </div>
  )
}

const Figures = () => (
  <div className="flex gap-8 border border-[#262626] bg-[#141414] px-4 py-3">
    {[
      ['Quote', '$29,000'],
      ['Delivery', 'Mar 12, 2027'],
    ].map(([k, v]) => (
      <div key={k} className="grid gap-1.5">
        <p className={small}>{k}</p>
        <p className="text-base font-medium">{v}</p>
      </div>
    ))}
  </div>
)

const primaryAction = 'flex h-8 flex-1 items-center justify-center text-xs font-medium text-[#181818]'
const outlineAction = 'flex h-8 flex-1 items-center justify-center gap-2 border border-white/15 bg-[#0E0E0E] text-xs font-medium'

function Cells({ rows }: { rows: [string, string][] }) {
  return (
    <div className="grid grid-cols-2 border-b border-[#262626]">
      {rows.map(([k, v], i) => (
        <div key={k} className={`grid min-w-0 gap-1.5 border-[#262626] px-4 py-3.5 ${i % 2 ? '' : 'border-e'} ${i < rows.length - 2 ? 'border-b' : ''}`}>
          <p className={small}>{k}</p>
          <p className={`truncate font-medium ${k === 'Quote' ? 'text-base' : 'text-xs'}`}>{v}</p>
        </div>
      ))}
    </div>
  )
}

function CustomRequest({ screen }: { screen: 'quote' | 'awaiting' | 'paid' }) {
  const reduce = useReducedMotion()
  const status: StatusKey = screen === 'quote' ? 'quote_sent' : screen === 'awaiting' ? 'awaiting_payment' : 'in_progress'
  return (
    <TeloaRoot width={SCREEN_W} height={SCREEN_H} className="flex flex-col">
      <TopBar page="Custom requests" />
      <div className="min-h-0 flex-1 p-4">
        <section className="flex h-full flex-col overflow-hidden border border-[#373737]">
          <div className="shrink-0 bg-[#171717]">
            <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3.5 border-b border-[#262626] p-4">
              <span className={`${square} border border-[#373737] bg-[#0E0E0E]`}>
                <Icon name="chevronLeft" />
              </span>
              <p className="text-[11px]/4 font-medium tracking-[0.04em] text-[#F5F3F0]/50 uppercase">Custom request</p>
              <StatusTag status={status} />
              <p className="col-span-3 text-xl/7 font-medium">{PROJECT}</p>
              <span className={`${outlineAction} col-span-3 h-9!`}>
                Quote &amp; project plan <span className="font-normal text-[#F5F3F0]/60">↗</span>
              </span>
            </header>

            {screen === 'quote' ? (
              <Step title="Quote & project plan" aside="Valid for 14 days">
                <Figures />
                <div className="flex gap-2">
                  <span className={primaryAction} style={{ backgroundImage: GRADIENT }}>Accept quote</span>
                  <span className={outlineAction}>Request changes</span>
                </div>
              </Step>
            ) : screen === 'awaiting' ? (
              <Step title="Invoice" aside="Due by Jan 18, 2027">
                <Figures />
                <div className="flex gap-2">
                  <span className={primaryAction} style={{ backgroundImage: GRADIENT }}>Pay invoice</span>
                  <span className={outlineAction}>View invoice</span>
                </div>
                <p className="text-[11px] text-[#F5F3F0]/45">Payments are processed securely by Stripe. A receipt is emailed automatically.</p>
              </Step>
            ) : (
              <>
                <motion.div className="grid gap-3 overflow-hidden border-b border-[#262626] bg-[#0F1712] px-4 py-3.5" initial={reduce ? false : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
                  <div className="grid gap-1">
                    <p className="text-[13px] font-medium text-[#4ADE80]">Payment received</p>
                    <p className="text-xs/[18px] text-[#F5F3F0]/70">Thank you. $29,000 is paid and your project has started.</p>
                  </div>
                  <span className={`${outlineAction} h-9! flex-none`}>Download invoice</span>
                </motion.div>
                <Cells
                  rows={[
                    ['Quote', '$29,000'],
                    ['Agreement', 'Accepted Jan 4'],
                    ['Delivery', 'Mar 12, 2027'],
                    ['Budget', '$15K - $50K'],
                  ]}
                />
              </>
            )}

            <div className="grid gap-1.5 border-b border-[#262626] px-4 py-3.5">
              <p className={small}>Services</p>
              <p className="text-xs font-medium">Custom build/development, UI/UX &amp; product design</p>
            </div>
            {screen === 'paid' ? null : (
              <Cells
                rows={[
                  ['Submitted', 'Jan 4, 2027'],
                  ['Links', 'kally.xyz ↗'],
                ]}
              />
            )}
          </div>
          <div className="flex shrink-0 bg-[#171717]">
            {['Messages', 'Brief', 'Files'].map((t, i) => (
              <span key={t} className={`flex h-10 flex-1 items-center justify-center border-[#262626] text-xs ${i ? 'border-b text-[#F5F3F0]/50' : 'border-e bg-[#0E0E0E] font-medium'} ${i === 2 ? 'border-s' : ''}`}>
                {t}
              </span>
            ))}
          </div>
          <div className="flex min-h-0 flex-1 flex-col justify-center overflow-hidden px-4">
            {screen === 'paid' ? <StatusChange from="awaiting_payment" to="in_progress" time="12:05 PM" /> : screen === 'awaiting' ? <StatusChange from="quote_sent" to="awaiting_payment" time="11:52 AM" /> : <StatusChange from="quote_pending" to="quote_sent" time="11:40 AM" />}
          </div>
          <div className="flex min-h-14 shrink-0 items-center gap-1 border-t border-[#373737] bg-[#141414] py-2 ps-4 pe-2">
            <p className="flex-1 truncate text-xs/5 text-[#F5F3F0]/40">Write a message…</p>
            <span className="inline-flex size-8 items-center justify-center text-[#F5F3F0]/55"><Icon name="smile" /></span>
            <span className="inline-flex size-8 items-center justify-center text-[#F5F3F0]/55"><Icon name="paperclip" /></span>
            <span className="inline-flex size-10 items-center justify-center bg-[#F5F3F0] text-[#181818]"><Icon name="arrowRight" /></span>
          </div>
        </section>
      </div>
      <AnimatePresence>
        {screen === 'quote' ? (
          <Over key="accept">
            <div className="border border-[#373737] bg-[#0E0E0E]">
              <header className="flex items-start justify-between border-b border-[#373737] bg-[#141414] px-5 py-4">
                <p className="text-base/6 font-medium">Accept this quote?</p>
                <span className="inline-flex size-7 items-center justify-center border border-[#373737] text-[#F5F3F0]/70"><Icon name="x" size={13} /></span>
              </header>
              <div className="grid justify-items-center gap-5 px-5 py-7">
                <DoneArt />
                <p className="max-w-[340px] text-center text-[13px]/5 text-balance text-[#F5F3F0]/70">
                  <span className="text-[#F5F3F0]">$29,000</span> for “{PROJECT}”. You’ll get an invoice to pay within 14 days, and work starts once it’s paid.
                </p>
              </div>
              <footer className="flex justify-end gap-2 border-t border-[#373737] bg-[#141414] px-5 py-3.5">
                <span className="inline-flex h-9 items-center border border-[#373737] px-4 text-xs font-medium">Not yet</span>
                <span data-target="accept" className="inline-flex h-9 items-center px-4 text-xs font-medium text-[#181818]" style={{ backgroundImage: GRADIENT }}>Accept quote</span>
              </footer>
            </div>
          </Over>
        ) : null}
      </AnimatePresence>
    </TeloaRoot>
  )
}

// ---------- app.teloa.xyz: pay the invoice ----------

const STRIPE =
  'M59.321 14.2632C59.321 10.0998 57.305 6.81478 53.4512 6.81478C49.5812 6.81478 47.2394 10.0998 47.2394 14.2308C47.2394 19.125 50.0024 21.5964 53.9714 21.5964C55.9064 21.5964 57.3698 21.1572 58.475 20.5398V17.2872C57.3698 17.8398 56.1008 18.1818 54.4916 18.1818C52.9148 18.1818 51.5162 17.6292 51.3362 15.7104H59.2886C59.2886 15.498 59.321 14.652 59.321 14.2632ZM51.2876 12.717C51.2876 10.881 52.4108 10.116 53.435 10.116C54.425 10.116 55.4834 10.8792 55.4834 12.717H51.2876ZM40.961 6.81478C39.368 6.81478 38.3438 7.56178 37.775 8.08198L37.5626 7.07398H33.9842V26.037L38.0504 25.173L38.0666 20.5722C38.6516 20.9952 39.5138 21.5982 40.9466 21.5982C43.8554 21.5982 46.5068 19.2546 46.5068 14.0994C46.4888 9.38338 43.805 6.81478 40.961 6.81478ZM39.9854 18.0198C39.026 18.0198 38.4554 17.6778 38.0666 17.2548L38.0504 11.2212C38.4734 10.7496 39.0584 10.4238 39.9854 10.4238C41.465 10.4238 42.4892 12.0834 42.4892 14.2128C42.4892 16.3926 41.4794 18.0198 39.9854 18.0198ZM32.4722 4.97698V1.67578L28.3898 2.53798V5.85538L32.4722 4.97698ZM28.3898 7.09018H32.4722V21.3192H28.3898V7.09018ZM24.0158 8.29438L23.7566 7.09018H20.243V21.321H24.3092V11.6766C25.2686 10.4238 26.894 10.6506 27.398 10.8306V7.09018C26.8778 6.89578 24.9752 6.53758 24.0158 8.29438ZM15.8852 3.56218L11.9162 4.40818L11.9 17.433C11.9 19.8396 13.7054 21.6126 16.112 21.6126C17.4458 21.6126 18.4214 21.3696 18.9578 21.0762V17.775C18.4376 17.9856 15.869 18.7344 15.869 16.3278V10.5552H18.9578V7.09018H15.869L15.8852 3.56218ZM4.89263 11.2212C4.89263 10.5876 5.41283 10.3428 6.27323 10.3428C7.50983 10.3428 9.07043 10.7172 10.307 11.3832V7.56178C9.02359 7.05576 7.65457 6.80212 6.27503 6.81478C2.97203 6.81478 0.777832 8.53738 0.777832 11.4174C0.777832 15.9048 6.95723 15.1902 6.95723 17.1234C6.95723 17.8722 6.30743 18.117 5.39663 18.117C4.04663 18.117 2.32223 17.5644 0.956032 16.8156V20.6856C2.46803 21.3372 3.99803 21.6126 5.39663 21.6126C8.77883 21.6126 11.1026 19.9386 11.1026 17.0262C11.0882 12.1806 4.89263 13.0428 4.89263 11.2212Z'

/** One of Stripe's own fields, styled as the app styles them. */
function CardField({ name, value, right, className = '' }: { name: string; value: string; right?: ReactNode; className?: string }) {
  return (
    <div className={`grid ${className}`} style={{ gap: 8 }}>
      <p className="text-[#A7A5A3]" style={{ fontSize: 12, lineHeight: '16px' }}>{name}</p>
      <span className="flex items-center justify-between border border-[#373737] bg-[#141414]" style={{ height: 44, padding: '0 14px', fontSize: 14 }}>
        {value}
        {right}
      </span>
    </div>
  )
}

function Pay() {
  return (
    <TeloaRoot width={SCREEN_W} height={SCREEN_H} className="flex flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-[#373737] bg-[#141414] px-4">
        <img src={LOGO} alt="Teloa" className="h-6" />
        <span className="inline-flex h-9 items-center border border-white/15 bg-[#0E0E0E] px-4 text-xs font-medium">← Back to app</span>
      </header>
      <div className="mx-4 border-x border-[#373737]">
        <ScrollToEnd height={SCREEN_H - 58} delay={450}>
          <div className="border-b border-[#373737]">
            <div className="flex flex-col items-start gap-5 border-b border-[#373737] px-5 py-6">
              <span className="inline-flex h-9 items-center border border-white/15 px-3 text-xs font-medium">← Back to project</span>
              <div className="grid gap-3">
                <Heading size={38}>Pay your invoice</Heading>
                <p className="text-sm/[20px] text-[#F5F3F0]/70">Work starts as soon as your payment goes through.</p>
              </div>
              <span className="inline-flex h-[38px] items-center border border-white/15 px-4 text-sm font-medium">View invoice</span>
            </div>
            <div className="px-5 py-1.5">
              {[
                ['Invoice', 'TELOA-0041'],
                ['Project', PROJECT],
                ['Delivery', 'Mar 12, 2027'],
              ].map(([k, v]) => (
                <p key={k} className="flex justify-between border-b border-[#262626] py-3.5 text-[13px]/[17px] last:border-b-0">
                  <span className="text-[#F5F3F0]/50">{k}</span>
                  <span className="font-medium">{v}</span>
                </p>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-5 px-5 py-6">
            <div className="flex items-center justify-between border-y border-[#373737] py-3.5">
              <div className="grid gap-1">
                <p className="text-[13px] font-medium">Total due</p>
                <p className="text-[11px] text-[#F5F3F0]/50">Due by Jan 18, 2027</p>
              </div>
              <p className="text-2xl text-white">$29,000</p>
            </div>
            <div className="flex items-center justify-between border border-white/15 bg-white/5 px-4 py-3.5">
              <p className="flex items-center gap-2.5 text-[13px] font-medium">
                <Icon name="lock" />
                Secure payment by
              </p>
              <svg viewBox="0 0 60 27" width="60" height="27" fill="#fff" aria-label="Stripe" role="img">
                <path fillRule="evenodd" clipRule="evenodd" d={STRIPE} />
              </svg>
            </div>
            <div className="grid grid-cols-2" style={{ gap: '16px 12px' }}>
              <CardField
                className="col-span-2"
                name="Card number"
                value="4242 4242 4242 4242"
                right={
                  <svg width="26" height="17" viewBox="0 0 26 17" aria-label="Visa" role="img">
                    <rect width="26" height="17" rx="2" fill="#fff" />
                    <text x="13" y="12" textAnchor="middle" fontSize="8.500" fontWeight="800" fontStyle="italic" fontFamily="Arial, sans-serif" fill="#1A1F71">VISA</text>
                  </svg>
                }
              />
              <CardField name="Expiration date" value="12 / 29" />
              <CardField name="Security code" value="123" />
              <CardField className="col-span-2" name="Country" value="Nigeria" right={<Icon name="chevronDown" className="opacity-50" />} />
            </div>
            <span data-target="pay" className="flex h-10 items-center justify-center border border-[#D3D3D3] text-sm font-medium text-[#181818]" style={{ backgroundImage: GRADIENT }}>Pay $29,000</span>
            <p className="text-center text-[11px]/[17px] text-balance text-[#F5F3F0]/45">Your card details go straight to Stripe. Teloa never sees or stores your card number. A receipt is emailed to you.</p>
          </div>
        </ScrollToEnd>
      </div>
    </TeloaRoot>
  )
}

export function TeloaPhone({ screen }: { screen: TeloaPhoneScreen }) {
  return (
    <Stars.Provider value={screen === 'replay'}>
      {screen === 'site' ? (
        <Site />
      ) : screen === 'cal' ? (
        <Booking />
      ) : screen === 'register' ? (
        <Register />
      ) : screen === 'dashboard' ? (
        <Dashboard />
      ) : screen === 'request' || screen === 'replay' ? (
        <CreateRequest />
      ) : screen === 'submitted' ? (
        <Submitted />
      ) : screen === 'pay' ? (
        <Pay />
      ) : (
        <CustomRequest screen={screen} />
      )}
    </Stars.Provider>
  )
}
