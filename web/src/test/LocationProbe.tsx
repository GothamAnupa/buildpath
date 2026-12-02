import { useLocation } from 'react-router'

/** Exposes the current route to tests as data-testid="location". */
export function LocationProbe() {
  const { pathname } = useLocation()
  return <div data-testid="location">{pathname}</div>
}
