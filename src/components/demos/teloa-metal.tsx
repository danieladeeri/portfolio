'use client'

import { useSyncExternalStore } from 'react'
import { useReducedMotion } from 'motion/react'
import { isMetalFxSupported, MetalFx, type MaskFn } from 'metal-fx'
import { Sparkle } from './teloa-ui'

const SPARKLE = 'M8 0C8.6 4.4 11.6 7.4 16 8C11.6 8.6 8.6 11.6 8 16C7.4 11.6 4.4 8.6 0 8C4.4 7.4 7.4 4.4 8 0Z'

/** Keeps the metal only inside the sparkle. */
const sparkleMask: MaskFn = (ctx, w, h) => {
  ctx.save()
  ctx.scale(w / 16, h / 16)
  ctx.fill(new Path2D(SPARKLE))
  ctx.restore()
}

const noop = () => () => {}
const useMetal = () => useSyncExternalStore(noop, () => isMetalFxSupported(), () => false)

/**
 * The Ask Teloa sparkle with the app's moving liquid metal (metal-fx, set up
 * as Teloa's MetalSparkle is). Without WebGL2 it falls back to the kit's
 * gradient sparkle; with reduced motion the metal holds still.
 */
export function MetalSparkle({ size = 72 }: { size?: number }) {
  const metal = useMetal()
  const reduce = useReducedMotion() ?? false
  if (!metal) return <Sparkle size={size} still={reduce} />
  return (
    <MetalFx
      preset="chromatic"
      theme="dark"
      borderRadius={0}
      strength={1}
      shaderScale={1.6}
      mask={sparkleMask}
      disableGlow
      normalizeHostStyles={false}
      paused={reduce}
      // The library rings its box with a faint line and glow; the sparkle sits on its own.
      className="before:hidden! after:hidden!"
      style={{ width: size, height: size, background: 'transparent' }}
    >
      <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className="block">
        <path d={SPARKLE} fill="transparent" />
      </svg>
    </MetalFx>
  )
}
