'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/** Inside the CMS live-preview frame: reload the draft whenever the editor saves. */
export function RefreshOnSave({ cmsOrigin }: { cmsOrigin: string }) {
  const router = useRouter()

  useEffect(() => {
    if (window.parent === window) return
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== cmsOrigin) return
      const data = event.data as { type?: string } | null
      if (data?.type === 'payload-document-event') router.refresh()
    }
    window.addEventListener('message', onMessage)
    window.parent.postMessage({ type: 'payload-live-preview', ready: true }, cmsOrigin)
    return () => window.removeEventListener('message', onMessage)
  }, [cmsOrigin, router])

  return null
}
