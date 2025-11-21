import { useQuery } from '@tanstack/react-query'
import { LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ThemeSwitcher } from '@/components/theme-switcher'
import { useAuth } from '@/hooks/use-auth'
import { getSelectedOrg, setSelectedOrg } from '@/lib/auth'
import { getOrgs } from '@/services/api'
import type { Org } from '@/types'
import { FlowRunsList } from '@/components/flow-runs-list'

export function DashboardPage() {
  const { user, logout } = useAuth()
  const [selectedOrg, setSelectedOrgState] = useState<Org | null>(null)

  const { data: orgs = [] } = useQuery({
    queryKey: ['orgs'],
    queryFn: getOrgs,
  })

  // Load selected org from localStorage on mount
  useEffect(() => {
    const storedOrg = getSelectedOrg()
    if (storedOrg) {
      setSelectedOrgState(storedOrg)
    }
  }, [])

  const handleOrgChange = (orgId: string) => {
    const org = orgs.find((o) => o.id === orgId)
    if (org) {
      setSelectedOrg(org)
      setSelectedOrgState(org)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <div>
            <h1 className="text-2xl font-bold">Conversation Validator</h1>
            <p className="text-sm text-muted-foreground">Welcome, {user?.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeSwitcher />
            <Button variant="outline" onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Select Organization</CardTitle>
            <CardDescription>Choose an organization to view its flow runs</CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              value={selectedOrg?.id ?? ''}
              onValueChange={handleOrgChange}
            >
              <SelectTrigger className="w-full max-w-md">
                <SelectValue placeholder="Select an organization" />
              </SelectTrigger>
              <SelectContent>
                {orgs.map((org) => (
                  <SelectItem key={org.id} value={org.id}>
                    {org.name} ({org.authId})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {selectedOrg && <FlowRunsList org={selectedOrg} />}
      </main>
    </div>
  )
}

