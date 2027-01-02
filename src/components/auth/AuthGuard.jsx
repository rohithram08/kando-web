import { useStudyDestination } from './studyDestination'
import React from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import LoadingSpinner from '../ui/LoadingSpinner'
import './account.css'

export default function AuthGuard({children = undefined, requireAuth = true}) {
  const { destination } = useStudyDestination()
  const {user,loading} = useAuth()
  if (loading) return <div className="k-account k-account-wait bg-background"><LoadingSpinner /></div>
  if (requireAuth && !user) return <Navigate replace to="/login" />
  if (!requireAuth && user) return <Navigate replace to={destination} />
  return children ?? <Outlet />
}
