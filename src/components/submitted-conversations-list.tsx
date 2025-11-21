import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar, Check, CheckCircle2, ExternalLink, Send, X, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import type { ConversationTag, Org, SubmittedConversation } from '@/types'
import {
  getSubmittedConversationsForOrg,
  unmarkSubmittedConversation,
  updateSubmittedConversationTag,
} from '@/services/api'

interface SubmittedConversationsListProps {
  org: Org
}

export function SubmittedConversationsList({ org }: SubmittedConversationsListProps) {
  const [selectedConversation, setSelectedConversation] = useState<SubmittedConversation | null>(
    null,
  )
  const [pendingTagChanges, setPendingTagChanges] = useState<Map<number, ConversationTag>>(new Map())
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const { data: submittedConversations = [], isLoading, refetch } = useQuery({
    queryKey: ['submittedConversations', org.authId],
    queryFn: () => getSubmittedConversationsForOrg(org.authId),
    enabled: !!org.authId,
  })

  const unmarkMutation = useMutation({
    mutationFn: (flowRunUniqueId: number) => unmarkSubmittedConversation(flowRunUniqueId, org.authId),
    onSuccess: () => {
      toast({
        title: 'Unmarked',
        description: 'Conversation removed from submitted list',
      })
      queryClient.invalidateQueries({ queryKey: ['submittedConversations'] })
      queryClient.invalidateQueries({ queryKey: ['flowRuns'] })
      refetch()
      setSelectedConversation(null)
    },
    onError: () => {
      toast({
        title: 'Error',
        description: 'Failed to unmark conversation',
        variant: 'destructive',
      })
    },
  })

  const updateTagMutation = useMutation({
    mutationFn: async (updates: Array<{ flowRunUniqueId: number; newTag: ConversationTag }>) => {
      const results = await Promise.all(
        updates.map(({ flowRunUniqueId, newTag }) =>
          updateSubmittedConversationTag(flowRunUniqueId, newTag, org.authId),
        ),
      )
      return results
    },
    onSuccess: (updated) => {
      const count = updated.length
      toast({
        title: 'Tags updated',
        description: `${count} conversation${count !== 1 ? 's' : ''} updated successfully`,
      })
      queryClient.invalidateQueries({ queryKey: ['submittedConversations'] })
      refetch()
      setPendingTagChanges(new Map())
      // Update selected conversation if it was updated
      if (selectedConversation) {
        const updatedSelected = updated.find(
          (u) => u.flowRunUniqueId === selectedConversation.flowRunUniqueId,
        )
        if (updatedSelected) {
          setSelectedConversation(updatedSelected)
        }
      }
    },
    onError: () => {
      toast({
        title: 'Error',
        description: 'Failed to update tags',
        variant: 'destructive',
      })
    },
  })

  const handleUnmark = (flowRunUniqueId: number) => {
    unmarkMutation.mutate(flowRunUniqueId)
    // Remove from pending changes
    const newPending = new Map(pendingTagChanges)
    newPending.delete(flowRunUniqueId)
    setPendingTagChanges(newPending)
  }

  const handleTagChange = (flowRunUniqueId: number, newTag: ConversationTag) => {
    const currentTag = submittedConversations.find((s) => s.flowRunUniqueId === flowRunUniqueId)?.tag
    if (currentTag === newTag) {
      // Remove from pending if same as current
      const newPending = new Map(pendingTagChanges)
      newPending.delete(flowRunUniqueId)
      setPendingTagChanges(newPending)
    } else {
      // Add to pending changes
      const newPending = new Map(pendingTagChanges)
      newPending.set(flowRunUniqueId, newTag)
      setPendingTagChanges(newPending)
    }
  }

  const handleSubmitAllChanges = () => {
    if (pendingTagChanges.size === 0) return

    const updates = Array.from(pendingTagChanges.entries()).map(([flowRunUniqueId, newTag]) => ({
      flowRunUniqueId,
      newTag,
    }))

    updateTagMutation.mutate(updates)
  }

  const handleCancelAllChanges = () => {
    setPendingTagChanges(new Map())
  }

  // Reset pending change when conversation changes
  const handleConversationSelect = (conversation: SubmittedConversation) => {
    setSelectedConversation(conversation)
  }

  const pendingCount = pendingTagChanges.size

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">Loading submitted conversations...</p>
        </CardContent>
      </Card>
    )
  }

  if (submittedConversations.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">No submitted conversations found</p>
        </CardContent>
      </Card>
    )
  }

  const getTagVariant = (tag: string) => {
    switch (tag) {
      case 'valid':
        return 'success'
      case 'invalid':
        return 'destructive'
      case 'other':
        return 'secondary'
      default:
        return 'outline'
    }
  }

  return (
    <div className="space-y-6">
      {pendingCount > 0 && (
        <Card className="border-primary">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold">
                  {pendingCount} conversation{pendingCount !== 1 ? 's' : ''} with pending tag changes
                </p>
                <p className="text-sm text-muted-foreground">
                  Click Submit to apply all changes or Cancel to discard
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={handleSubmitAllChanges}
                  disabled={updateTagMutation.isPending || unmarkMutation.isPending}
                >
                  <Send className="mr-2 h-4 w-4" />
                  {updateTagMutation.isPending ? 'Submitting...' : `Submit ${pendingCount} Change${pendingCount !== 1 ? 's' : ''}`}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleCancelAllChanges}
                  disabled={updateTagMutation.isPending || unmarkMutation.isPending}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Submitted Conversations</CardTitle>
            <CardDescription>
              {submittedConversations.length} conversation
              {submittedConversations.length !== 1 ? 's' : ''} submitted (ordered by submission time)
              {pendingCount > 0 && (
                <span className="ml-2 text-primary">
                  • {pendingCount} pending change{pendingCount !== 1 ? 's' : ''}
                </span>
              )}
            </CardDescription>
          </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {submittedConversations.map((submitted) => (
              <div
                key={submitted.id}
                className={`cursor-pointer rounded-lg border p-4 transition-colors hover:bg-accent ${
                  selectedConversation?.id === submitted.id ? 'border-primary bg-accent' : ''
                }`}
                onClick={() => handleConversationSelect(submitted)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <h3 className="font-semibold">{submitted.flowRunData.flowName}</h3>
                      <Badge
                        variant={getTagVariant(pendingTagChanges.get(submitted.flowRunUniqueId) || submitted.tag)}
                      >
                        {pendingTagChanges.get(submitted.flowRunUniqueId) || submitted.tag}
                        {pendingTagChanges.has(submitted.flowRunUniqueId) && (
                          <span className="ml-1 text-xs opacity-75">(pending)</span>
                        )}
                      </Badge>
                      <Badge
                        variant={
                          submitted.flowRunData.status === 'COMPLETED' ? 'success' : 'secondary'
                        }
                      >
                        {submitted.flowRunData.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mb-2">
                      Channel: {submitted.flowRunData.channel}
                    </p>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Created: {new Date(submitted.createdAt).toLocaleString()}
                      </div>
                      {submitted.updatedAt !== submitted.createdAt && (
                        <div className="flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          Updated: {new Date(submitted.updatedAt).toLocaleString()}
                        </div>
                      )}
                      <span>ID: {submitted.flowRunUniqueId}</span>
                    </div>
                  </div>
                  {submitted.flowRunData.jsonUrl && (
                    <ExternalLink className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {selectedConversation && (
        <Card className="h-fit max-h-[calc(100vh-200px)] flex flex-col">
          <CardHeader className="flex-shrink-0">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <CardTitle className="mb-2">{selectedConversation.flowRunData.flowName}</CardTitle>
                <CardDescription>
                  Flow Run ID: {selectedConversation.flowRunData.flowRunId.slice(0, 8)}...
                </CardDescription>
                <div className="mt-2 flex gap-2 flex-wrap">
                  <Badge
                    variant={getTagVariant(
                      pendingTagChanges.get(selectedConversation.flowRunUniqueId) ||
                        selectedConversation.tag,
                    )}
                  >
                    Tagged as:{' '}
                    {pendingTagChanges.get(selectedConversation.flowRunUniqueId) ||
                      selectedConversation.tag}
                    {pendingTagChanges.has(selectedConversation.flowRunUniqueId) && (
                      <span className="ml-1 text-xs opacity-75">(pending)</span>
                    )}
                  </Badge>
                  <Badge variant="outline">
                    Submitted: {new Date(selectedConversation.createdAt).toLocaleString()}
                  </Badge>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelectedConversation(null)}>
                <XCircle className="h-5 w-5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden flex flex-col">
            <div className="mb-4 space-y-2">
              <p className="text-sm font-semibold">Change Tag:</p>
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant={
                    (pendingTagChanges.get(selectedConversation.flowRunUniqueId) ||
                      selectedConversation.tag) === 'valid'
                      ? 'default'
                      : 'outline'
                  }
                  size="sm"
                  onClick={() => handleTagChange(selectedConversation.flowRunUniqueId, 'valid')}
                  disabled={updateTagMutation.isPending || unmarkMutation.isPending}
                  className={
                    (pendingTagChanges.get(selectedConversation.flowRunUniqueId) ||
                      selectedConversation.tag) === 'valid'
                      ? 'bg-green-600 hover:bg-green-700'
                      : ''
                  }
                >
                  <Check className="mr-2 h-4 w-4" />
                  Valid
                </Button>
                <Button
                  variant={
                    (pendingTagChanges.get(selectedConversation.flowRunUniqueId) ||
                      selectedConversation.tag) === 'invalid'
                      ? 'default'
                      : 'outline'
                  }
                  size="sm"
                  onClick={() => handleTagChange(selectedConversation.flowRunUniqueId, 'invalid')}
                  disabled={updateTagMutation.isPending || unmarkMutation.isPending}
                  className={
                    (pendingTagChanges.get(selectedConversation.flowRunUniqueId) ||
                      selectedConversation.tag) === 'invalid'
                      ? 'bg-red-600 hover:bg-red-700'
                      : ''
                  }
                >
                  <X className="mr-2 h-4 w-4" />
                  Invalid
                </Button>
                <Button
                  variant={
                    (pendingTagChanges.get(selectedConversation.flowRunUniqueId) ||
                      selectedConversation.tag) === 'other'
                      ? 'default'
                      : 'outline'
                  }
                  size="sm"
                  onClick={() => handleTagChange(selectedConversation.flowRunUniqueId, 'other')}
                  disabled={updateTagMutation.isPending || unmarkMutation.isPending}
                >
                  Other
                </Button>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleUnmark(selectedConversation.flowRunUniqueId)}
                disabled={updateTagMutation.isPending || unmarkMutation.isPending}
                className="mt-2 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
              >
                <XCircle className="mr-2 h-4 w-4" />
                Unmark & Remove from Submitted
              </Button>
            </div>

            {selectedConversation.conversationData ? (
              <div className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Conversation Data</h4>
                  <pre className="rounded-md bg-muted p-4 text-xs overflow-auto max-h-[400px]">
                    {JSON.stringify(selectedConversation.conversationData, null, 2)}
                  </pre>
                </div>
                <div className="text-xs text-muted-foreground">
                  <p>Created: {new Date(selectedConversation.createdAt).toLocaleString()}</p>
                  {selectedConversation.updatedAt !== selectedConversation.createdAt && (
                    <p>Updated: {new Date(selectedConversation.updatedAt).toLocaleString()}</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center py-8">
                <p className="text-muted-foreground">No conversation data available</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      </div>
    </div>
  )
}
