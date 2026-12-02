import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useServices } from '../../app/services-context'
import { useAuth } from '../../auth/auth-context'
import type { Profile, ProfilePatch } from './types'

export const profileKey = (userId: string | undefined) => ['profile', userId] as const

/** The signed-in user's profile. Keyed by user id so accounts never share cached data. */
export function useProfile() {
  const { api } = useServices()
  const { status, user } = useAuth()
  return useQuery({
    queryKey: profileKey(user?.id),
    queryFn: () => api.getMe(),
    enabled: status === 'signedIn',
  })
}

export function useUpdateProfile() {
  const { api } = useServices()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (patch: ProfilePatch) => api.updateMe(patch),
    onSuccess: (profile: Profile) => {
      queryClient.setQueryData(profileKey(user?.id), profile)
    },
  })
}
