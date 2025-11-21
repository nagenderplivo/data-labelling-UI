import { Bot, Calendar, Info, User } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import type { ConversationMessage, ParsedConversation } from '@/lib/conversation-parser'

interface FormattedConversationProps {
  conversation: ParsedConversation
}

export function FormattedConversation({ conversation }: FormattedConversationProps) {
  const { messages, metadata } = conversation

  if (messages.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-center py-8">
          <p className="text-muted-foreground">No messages found in conversation data</p>
        </div>
        {Object.keys(metadata).length > 0 && (
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 mb-3">
                <Info className="h-4 w-4 text-muted-foreground" />
                <h3 className="font-semibold text-sm">Available Data</h3>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {Object.entries(metadata).map(([key, value]) => (
                  <div key={key} className="flex flex-col">
                    <span className="text-muted-foreground capitalize">{key.replace(/_/g, ' ')}</span>
                    <span className="font-medium">
                      {typeof value === 'object' && value !== null
                        ? JSON.stringify(value, null, 2)
                        : String(value)}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Metadata section */}
      {Object.keys(metadata).length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 mb-3">
              <Info className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-semibold text-sm">Conversation Metadata</h3>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {Object.entries(metadata).map(([key, value]) => (
                <div key={key} className="flex flex-col">
                  <span className="text-muted-foreground capitalize">{key.replace(/_/g, ' ')}</span>
                  <span className="font-medium">
                    {typeof value === 'object' && value !== null
                      ? JSON.stringify(value, null, 2)
                      : String(value)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Messages */}
      <div className="space-y-3">
        <h3 className="font-semibold text-sm mb-3">Conversation Flow</h3>
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
      </div>
    </div>
  )
}

function MessageBubble({ message }: { message: ConversationMessage }) {
  const { type, content, timestamp, metadata } = message

  const formatTimestamp = (ts?: number | string) => {
    if (!ts) return null
    try {
      const date = typeof ts === 'number' ? new Date(ts) : new Date(ts)
      if (isNaN(date.getTime())) return null
      return date.toLocaleString()
    } catch {
      return null
    }
  }

  const getIcon = () => {
    switch (type) {
      case 'user':
        return <User className="h-4 w-4" />
      case 'bot':
        return <Bot className="h-4 w-4" />
      case 'event':
        return <Info className="h-4 w-4" />
      default:
        return <Info className="h-4 w-4" />
    }
  }

  const getBadgeVariant = () => {
    switch (type) {
      case 'user':
        return 'default'
      case 'bot':
        return 'secondary'
      case 'event':
        return 'outline'
      default:
        return 'outline'
    }
  }

  const getBubbleStyles = () => {
    switch (type) {
      case 'user':
        return 'bg-primary text-primary-foreground ml-auto'
      case 'bot':
        return 'bg-secondary text-secondary-foreground'
      case 'event':
        return 'bg-muted border border-border'
      default:
        return 'bg-muted'
    }
  }

  // For event/system messages, center them
  if (type === 'event') {
    return (
      <div className="flex justify-center">
        <div className="flex flex-col items-center max-w-[80%]">
          <div className="flex items-center gap-2 mb-1">
            <Badge variant={getBadgeVariant()} className="text-xs">
              Event
            </Badge>
            {timestamp && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {formatTimestamp(timestamp)}
              </span>
            )}
          </div>
          <div className={`rounded-lg p-3 break-words ${getBubbleStyles()}`}>
            <div className="text-sm whitespace-pre-wrap">{content}</div>
            {metadata && Object.keys(metadata).length > 0 && (
              <details className="mt-2">
                <summary className="text-xs cursor-pointer opacity-75 hover:opacity-100">
                  Show metadata
                </summary>
                <pre className="mt-2 text-xs bg-black/10 dark:bg-white/10 p-2 rounded overflow-auto">
                  {JSON.stringify(metadata, null, 2)}
                </pre>
              </details>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className={`flex gap-3 ${
        type === 'user' ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      <div className="flex-shrink-0">
        <div
          className={`flex items-center justify-center w-8 h-8 rounded-full ${
            type === 'user'
              ? 'bg-primary text-primary-foreground'
              : 'bg-secondary text-secondary-foreground'
          }`}
        >
          {getIcon()}
        </div>
      </div>
      <div className={`flex-1 min-w-0 ${type === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
        <div className="flex items-center gap-2 mb-1">
          <Badge variant={getBadgeVariant()} className="text-xs">
            {type === 'user' ? 'User' : 'Bot'}
          </Badge>
          {timestamp && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {formatTimestamp(timestamp)}
            </span>
          )}
        </div>
        <div
          className={`rounded-lg p-3 max-w-[80%] break-words ${
            type === 'user' ? 'rounded-tr-none' : 'rounded-tl-none'
          } ${getBubbleStyles()}`}
        >
          <div className="text-sm whitespace-pre-wrap">{content}</div>
          {metadata && Object.keys(metadata).length > 0 && (
            <details className="mt-2">
              <summary className="text-xs cursor-pointer opacity-75 hover:opacity-100">
                Show metadata
              </summary>
              <pre className="mt-2 text-xs bg-black/10 dark:bg-white/10 p-2 rounded overflow-auto">
                {JSON.stringify(metadata, null, 2)}
              </pre>
            </details>
          )}
        </div>
      </div>
    </div>
  )
}

