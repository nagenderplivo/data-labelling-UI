import { useNavigate } from 'react-router-dom'
import { clearAuth, getAuthUser, setAuthUser, type AuthUser } from '@/lib/auth'

export function useAuth() {
  const navigate = useNavigate()
  const user = getAuthUser()

  const login = (email: string, name: string, password: string) => {
    // Check password - you can change this to match your desired password
    // For production, this should be stored in environment variables or fetched from backend
    const validPassword = import.meta.env.VITE_LOGIN_PASSWORD || 'contacto2024'
    
    if (password !== validPassword) {
      throw new Error('Invalid password')
    }
    
    const authUser: AuthUser = { email, name }
    setAuthUser(authUser)
    navigate('/dashboard')
  }

  const logout = () => {
    clearAuth()
    navigate('/login')
  }

  return {
    user,
    isAuthenticated: !!user,
    login,
    logout,
  }
}

