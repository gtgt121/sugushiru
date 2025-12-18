"use client"

import { useState, useEffect } from "react"
import { permissionsClient, type Principal, type Resource, type Action } from "@/lib/permissions"

export function usePermission(principal: Principal | null, resource: Resource | null, action: Action) {
  const [allowed, setAllowed] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function checkPermission() {
      if (!principal || !resource) {
        setAllowed(false)
        setLoading(false)
        return
      }

      setLoading(true)
      const result = await permissionsClient.checkPermission(principal, resource, action)
      setAllowed(result)
      setLoading(false)
    }

    checkPermission()
  }, [principal, resource, action])

  return { allowed, loading }
}

export function usePermissions(
  principal: Principal | null,
  checks: Array<{ resource: Resource; action: Action }> | null,
) {
  const [permissions, setPermissions] = useState<Map<string, boolean>>(new Map())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function checkPermissions() {
      if (!principal || !checks) {
        setPermissions(new Map())
        setLoading(false)
        return
      }

      setLoading(true)
      const results = await permissionsClient.checkBulkPermissions(principal, checks)
      setPermissions(results)
      setLoading(false)
    }

    checkPermissions()
  }, [principal, checks])

  return { permissions, loading }
}
