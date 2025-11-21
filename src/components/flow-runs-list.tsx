import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar, CheckCircle2, ExternalLink, Send } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/hooks/use-toast'
import type { FlowRun, Org } from '@/types'
import {
  getFlowRuns,
  getMarkedFlowRunIds,
  submitMarkedConversations,
} from '@/services/api'
import { ConversationViewer } from './conversation-viewer.js'
import { SubmittedConversationsList } from './submitted-conversations-list.js'

interface FlowRunsListProps {
  org: Org
}

export function FlowRunsList({ org }: FlowRunsListProps) {
  const [selectedFlowRun, setSelectedFlowRun] = useState<FlowRun | null>(null)
  const [activeTab, setActiveTab] = useState<'pending' | 'submitted'>('pending')
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const { data: flowRuns = [], isLoading, refetch } = useQuery({
    queryKey: ['flowRuns', org.authId, activeTab],
    queryFn: () => getFlowRuns(org.authId, activeTab === 'submitted'),
    enabled: !!org.authId,
  })

  const { data: markedIds = [] } = useQuery({
    queryKey: ['markedFlowRunIds', org.authId],
    queryFn: () => getMarkedFlowRunIds(),
    enabled: !!org.authId,
  })

  const markedCount = markedIds.filter((id) => flowRuns.some((run) => run.id === id)).length

  const submitMutation = useMutation({
    mutationFn: async () => {
      const markedRuns = flowRuns.filter((run) => markedIds.includes(run.id))
      if (markedRuns.length === 0) {
        throw new Error('No conversations marked for submission')
      }

      // Fetch conversation data for all marked runs
      const conversationDataMap = new Map<number, unknown>()
      await Promise.all(
        markedRuns.map(async (run) => {
          if (run.jsonUrl) {
            try {
              const response = await fetch(run.jsonUrl)
              if (response.ok) {
                const data = await response.json()
                conversationDataMap.set(run.id, data)
              }
            } catch (error) {
              console.error(`Failed to fetch conversation data for run ${run.id}:`, error)
            }
          }
        }),
      )

      return submitMarkedConversations(markedRuns, conversationDataMap)
    },
    onSuccess: () => {
      toast({
        title: 'Success',
        description: `${markedCount} conversation(s) submitted successfully`,
      })
      queryClient.invalidateQueries({ queryKey: ['flowRuns'] })
      queryClient.invalidateQueries({ queryKey: ['markedFlowRunIds'] })
      queryClient.invalidateQueries({ queryKey: ['submittedConversations'] })
      refetch()
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to submit conversations',
        variant: 'destructive',
      })
    },
  })

  const handleSubmit = () => {
    if (markedCount === 0) {
      toast({
        title: 'No conversations marked',
        description: 'Please mark at least one conversation before submitting',
        variant: 'destructive',
      })
      return
    }
    submitMutation.mutate()
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">Loading flow runs...</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'pending' | 'submitted')}>
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="pending">
              Pending ({flowRuns.length})
            </TabsTrigger>
            <TabsTrigger value="submitted">Marked Conversations</TabsTrigger>
          </TabsList>
          {activeTab === 'pending' && markedCount > 0 && (
            <Button onClick={handleSubmit} disabled={submitMutation.isPending}>
              <Send className="mr-2 h-4 w-4" />
              {submitMutation.isPending ? 'Submitting...' : `Submit ${markedCount} Marked`}
            </Button>
          )}
        </div>

        <TabsContent value="pending" className="mt-4">
          {flowRuns.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center">
                <p className="text-muted-foreground">No pending flow runs found</p>
                {markedCount > 0 && (
                  <p className="text-sm text-muted-foreground mt-2">
                    You have {markedCount} conversation(s) marked. Click Submit to save them.
                  </p>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
              <Card className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-120px)] lg:flex lg:flex-col">
                <CardHeader className="flex-shrink-0">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Flow Runs</CardTitle>
                      <CardDescription>
                        {flowRuns.length} flow run{flowRuns.length !== 1 ? 's' : ''} found
                        {markedCount > 0 && (
                          <span className="ml-2 text-primary">
                            • {markedCount} marked
                          </span>
                        )}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto">
                  <div className="space-y-2">
                    {flowRuns.map((flowRun) => {
                      const isMarked = markedIds.includes(flowRun.id)
                      return (
                        <div
                          key={flowRun.id}
                          className={`cursor-pointer rounded-lg border p-4 transition-colors hover:bg-accent ${
                            selectedFlowRun?.id === flowRun.id
                              ? 'border-primary bg-accent'
                              : isMarked
                                ? 'border-green-500 bg-green-50 dark:bg-green-950'
                                : ''
                          }`}
                          onClick={() => setSelectedFlowRun(flowRun)}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <h3 className="font-semibold">{flowRun.flowName}</h3>
                                <Badge
                                  variant={flowRun.status === 'COMPLETED' ? 'success' : 'secondary'}
                                >
                                  {flowRun.status}
                                </Badge>
                                {isMarked && (
                                  <Badge variant="success" className="flex items-center gap-1">
                                    <CheckCircle2 className="h-3 w-3" />
                                    Marked
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground mb-2">
                                Channel: {flowRun.channel}
                              </p>
                              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                                <div className="flex items-center gap-1">
                                  <Calendar className="h-3 w-3" />
                                  {new Date(flowRun.createdAt).toLocaleDateString()}
                                </div>
                                <span>ID: {flowRun.id}</span>
                              </div>
                            </div>
                            {flowRun.jsonUrl && (
                              <ExternalLink className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>

              {selectedFlowRun && (
                <div className="lg:sticky lg:top-4">
                  <ConversationViewer
                    flowRun={selectedFlowRun}
                    onClose={() => setSelectedFlowRun(null)}
                  />
                </div>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="submitted" className="mt-4">
          <SubmittedConversationsList org={org} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
