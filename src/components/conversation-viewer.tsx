import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, X, XCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/hooks/use-toast'
import { parseConversationData } from '@/lib/conversation-parser'
import type { ConversationTag, FlowRun } from '@/types'
import {
  getConversationData,
  getTagForFlowRun,
  saveTag,
  unmarkTag,
} from '@/services/api'
import { FormattedConversation } from './formatted-conversation'

interface ConversationViewerProps {
  flowRun: FlowRun
  onClose: () => void
}

export function ConversationViewer({ flowRun, onClose }: ConversationViewerProps) {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [currentTag, setCurrentTag] = useState<ConversationTag | null>(null)

  const { data: conversationData, isLoading, error } = useQuery({
    queryKey: ['conversation', flowRun.jsonUrl],
    queryFn: () => getConversationData(flowRun.jsonUrl),
    enabled: !!flowRun.jsonUrl,
  })

  // Parse conversation data into structured format
  const parsedConversation = useMemo(() => {
    if (!conversationData) return null
    return parseConversationData(conversationData, flowRun.flowId)
  }, [conversationData, flowRun.flowId])

  // Update tag when flowRun changes
  useEffect(() => {
    if (flowRun.authId) {
      getTagForFlowRun(flowRun.id, flowRun.authId).then((tag) => {
        setCurrentTag(tag)
      })
    }
  }, [flowRun.id, flowRun.authId])

  const tagMutation = useMutation({
    mutationFn: (tag: ConversationTag) => saveTag(tag, flowRun.id),
    onSuccess: (_, tag) => {
      setCurrentTag(tag)
      // Invalidate both flowRuns and markedFlowRunIds queries to update the count
      queryClient.invalidateQueries({ queryKey: ['flowRuns'] })
      queryClient.invalidateQueries({ queryKey: ['markedFlowRunIds'] })
      toast({
        title: 'Tag saved',
        description: `Conversation marked as ${tag}`,
      })
    },
    onError: () => {
      toast({
        title: 'Error',
        description: 'Failed to save tag',
        variant: 'destructive',
      })
    },
  })

  const unmarkMutation = useMutation({
    mutationFn: () => unmarkTag(flowRun.id),
    onSuccess: () => {
      setCurrentTag(null)
      // Invalidate both flowRuns and markedFlowRunIds queries to update the count
      queryClient.invalidateQueries({ queryKey: ['flowRuns'] })
      queryClient.invalidateQueries({ queryKey: ['markedFlowRunIds'] })
      toast({
        title: 'Unmarked',
        description: 'Conversation tag removed',
      })
    },
    onError: () => {
      toast({
        title: 'Error',
        description: 'Failed to unmark conversation',
        variant: 'destructive',
      })
    },
  })

  const handleTagClick = (tag: ConversationTag) => {
    tagMutation.mutate(tag)
  }

  const handleUnmark = () => {
    unmarkMutation.mutate()
  }

  const getTagVariant = (tag: ConversationTag) => {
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
    <Card className="h-fit max-h-[calc(100vh-120px)] flex flex-col">
      <CardHeader className="flex-shrink-0">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="mb-2">{flowRun.flowName}</CardTitle>
            <CardDescription>
              Flow Run ID: {flowRun.flowRunId.slice(0, 8)}...
            </CardDescription>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <XCircle className="h-5 w-5" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden flex flex-col">
        <div className="mb-4 flex gap-2 flex-wrap">
          <Button
            variant={currentTag === 'valid' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleTagClick('valid')}
            disabled={tagMutation.isPending || unmarkMutation.isPending}
            className={currentTag === 'valid' ? 'bg-green-600 hover:bg-green-700' : ''}
          >
            <Check className="mr-2 h-4 w-4" />
            Valid
          </Button>
          <Button
            variant={currentTag === 'invalid' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleTagClick('invalid')}
            disabled={tagMutation.isPending || unmarkMutation.isPending}
            className={currentTag === 'invalid' ? 'bg-red-600 hover:bg-red-700' : ''}
          >
            <X className="mr-2 h-4 w-4" />
            Invalid
          </Button>
          <Button
            variant={currentTag === 'other' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleTagClick('other')}
            disabled={tagMutation.isPending || unmarkMutation.isPending}
          >
            Other
          </Button>
          {currentTag && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleUnmark}
              disabled={tagMutation.isPending || unmarkMutation.isPending}
              className="border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
            >
              <XCircle className="mr-2 h-4 w-4" />
              Unmark
            </Button>
          )}
        </div>

        {currentTag && (
          <div className="mb-4">
            <Badge variant={getTagVariant(currentTag)}>Tagged as: {currentTag}</Badge>
          </div>
        )}

        {isLoading && (
          <div className="flex items-center justify-center py-8">
            <p className="text-muted-foreground">Loading conversation data...</p>
          </div>
        )}

        {error && (
          <div className="flex items-center justify-center py-8">
            <p className="text-destructive">
              {error instanceof Error ? error.message : 'Failed to load conversation data'}
            </p>
          </div>
        )}

        {conversationData ? (
          <Tabs defaultValue="formatted" className="flex-1 overflow-hidden flex flex-col">
            <TabsList>
              <TabsTrigger value="formatted">Conversation</TabsTrigger>
              <TabsTrigger value="raw">Raw JSON</TabsTrigger>
            </TabsList>
            <TabsContent value="formatted" className="flex-1 overflow-auto">
              {parsedConversation ? (
                <FormattedConversation conversation={parsedConversation} />
              ) : (
                <div className="flex items-center justify-center py-8">
                  <p className="text-muted-foreground">Unable to parse conversation data</p>
                </div>
              )}
            </TabsContent>
            <TabsContent value="raw" className="flex-1 overflow-auto">
              <pre className="rounded-md bg-muted p-4 text-xs overflow-auto max-h-full">
                {JSON.stringify(conversationData, null, 2)}
              </pre>
            </TabsContent>
          </Tabs>
        ) : null}

        {!flowRun.jsonUrl && (
          <div className="flex items-center justify-center py-8">
            <p className="text-muted-foreground">No JSON URL available for this flow run</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

