import { useEffect, useRef } from 'react'
import { io } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import { API_ORIGIN } from './config'
import { getSession, onSessionChange } from './session'

/**
 * Live events from the server (same socket as the web portals). Each signed-in
 * user only receives their own events. Reconnects when the session token changes.
 */
export function useRealtime(event: string, onEvent: (data: any) => void) {
  const handler = useRef(onEvent)
  useEffect(() => {
    handler.current = onEvent
  })

  useEffect(() => {
    let socket: Socket | null = null
    const connect = (token: string | undefined) => {
      socket?.disconnect()
      socket = null
      if (!token) return
      socket = io(API_ORIGIN, { auth: { accessToken: token }, transports: ['websocket'] })
      socket.on(event, (d: unknown) => handler.current(d))
    }
    connect(getSession()?.accessToken)
    let lastToken = getSession()?.accessToken
    const off = onSessionChange((s) => {
      if (s?.accessToken !== lastToken) {
        lastToken = s?.accessToken
        connect(lastToken)
      }
    })
    return () => {
      off()
      socket?.disconnect()
    }
  }, [event])
}
