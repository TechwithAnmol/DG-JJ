import { useLocation } from 'react-router-dom'

const pathToTitle = (path) => {
  return path
    .split('/')
    .filter(Boolean)
    .map((s) => s.replace(/-/g, ' '))
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(' / ')
}

export default function Placeholder() {
  const { pathname } = useLocation()
  const title = pathToTitle(pathname) || 'Home'
  return <h2>{title}</h2>
}
