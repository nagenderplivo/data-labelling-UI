export interface ConversationMessage {
  id: string
  type: 'user' | 'bot' | 'event' | 'system'
  content: string
  timestamp?: number | string
  metadata?: Record<string, unknown>
}

export interface ParsedConversation {
  messages: ConversationMessage[]
  metadata: Record<string, unknown>
}

/**
 * Parses conversation data from various formats into a unified structure
 */
export function parseConversationData(data: unknown, _flowId?: string): ParsedConversation {
  if (!data || typeof data !== 'object' || data === null) {
    return { messages: [], metadata: {} }
  }

  // If data is directly an array, parse it as messages
  if (Array.isArray(data)) {
    const parsed = parseMessagesArray(data)
    return { messages: parsed, metadata: {} }
  }

  const dataObj = data as Record<string, unknown>
  const messages: ConversationMessage[] = []
  const metadata: Record<string, unknown> = {}
  
  // Auto-detect if roles are swapped by analyzing the message patterns
  // This will be determined after parsing messages
  let shouldInvertRoles = false

  // Extract metadata (non-message fields)
  const messageFieldNames = [
    'messages',
    'turns',
    'chunks',
    'events',
    'transcript',
    'conversation',
    'full_conversation',
    'fullConversation',
    'chat_history',
    'chatHistory',
    'dialogue',
    'interactions',
  ]

  for (const [key, value] of Object.entries(dataObj)) {
    if (!messageFieldNames.includes(key) && !Array.isArray(value)) {
      metadata[key] = value
    }
  }

  // Try to parse messages from different structures (check in priority order)
  if (dataObj.full_conversation || dataObj.fullConversation) {
    const fullConv = dataObj.full_conversation || dataObj.fullConversation
    if (Array.isArray(fullConv)) {
      messages.push(...parseMessagesArray(fullConv))
    } else if (fullConv && typeof fullConv === 'object') {
      messages.push(...extractMessagesFromObject(fullConv as Record<string, unknown>))
    }
  } else if (dataObj.transcript) {
    // Handle transcript structure
    messages.push(...parseTranscript(dataObj.transcript))
  } else if (dataObj.conversation) {
    // Handle conversation structure
    messages.push(...parseConversation(dataObj.conversation))
  } else if (Array.isArray(dataObj.messages)) {
    messages.push(...parseMessagesArray(dataObj.messages))
  } else if (Array.isArray(dataObj.turns)) {
    messages.push(...parseTurnsArray(dataObj.turns))
  } else if (Array.isArray(dataObj.chunks)) {
    messages.push(...parseChunksArray(dataObj.chunks))
  } else if (Array.isArray(dataObj.events)) {
    messages.push(...parseEventsArray(dataObj.events))
  } else if (dataObj.chat_history || dataObj.chatHistory) {
    const chatHist = dataObj.chat_history || dataObj.chatHistory
    if (Array.isArray(chatHist)) {
      messages.push(...parseMessagesArray(chatHist))
    } else if (chatHist && typeof chatHist === 'object') {
      messages.push(...extractMessagesFromObject(chatHist as Record<string, unknown>))
    }
  } else if (dataObj.dialogue) {
    if (Array.isArray(dataObj.dialogue)) {
      messages.push(...parseMessagesArray(dataObj.dialogue))
    } else if (dataObj.dialogue && typeof dataObj.dialogue === 'object') {
      messages.push(...extractMessagesFromObject(dataObj.dialogue as Record<string, unknown>))
    }
  } else if (dataObj.interactions) {
    if (Array.isArray(dataObj.interactions)) {
      messages.push(...parseMessagesArray(dataObj.interactions))
    }
  } else {
    // Check if the root object itself is an array (data might be directly an array)
    // This handles cases where the JSON is just an array of message objects
    if (Array.isArray(dataObj)) {
      messages.push(...parseMessagesArray(dataObj as unknown[]))
    } else {
      // Try to find any array that might contain messages
      for (const [, value] of Object.entries(dataObj)) {
        if (Array.isArray(value) && value.length > 0) {
          // Check if items in array have sender/role fields (likely messages)
          const firstItem = value[0]
          if (
            firstItem &&
            typeof firstItem === 'object' &&
            (firstItem as Record<string, unknown>).sender !== undefined
          ) {
            messages.push(...parseMessagesArray(value))
            break
          }
          const parsed = parseMessagesArray(value)
          if (parsed.length > 0) {
            messages.push(...parsed)
            break
          }
        }
      }

      // If still no messages, try to extract from the entire object structure
      // This handles cases where the data might be nested differently
      if (messages.length === 0) {
        messages.push(...extractMessagesFromObject(dataObj))
      }
    }
  }
  
  // Auto-detect if roles are swapped by analyzing message patterns
  // Check if messages classified as "user" look like bot responses (long, formal, structured)
  // and messages classified as "bot" look like user questions (short, casual, questions)
  if (messages.length >= 2) {
    let userLikeBotCount = 0
    let botLikeUserCount = 0
    let totalUserMessages = 0
    let totalBotMessages = 0
    
    messages.forEach((msg) => {
      if (msg.type === 'user' && msg.content) {
        totalUserMessages++
        const content = msg.content.toLowerCase().trim()
        // Bot-like patterns: formal language, long responses, structured info, greetings
        if (
          content.length > 80 ||
          content.includes('i can help') ||
          content.includes('i understand') ||
          content.includes('let me') ||
          content.includes('based on') ||
          content.includes('according to') ||
          content.includes('hello') ||
          content.includes('hi there') ||
          content.includes('how can i assist') ||
          content.includes('i\'m here to help') ||
          (content.length > 50 && !content.includes('?'))
        ) {
          userLikeBotCount++
        }
      } else if (msg.type === 'bot' && msg.content) {
        totalBotMessages++
        const content = msg.content.toLowerCase().trim()
        // User-like patterns: questions, short messages, casual language, requests
        if (
          content.includes('?') ||
          (content.length < 60 && (content.includes('what') || content.includes('how') || content.includes('when') || content.includes('why'))) ||
          content.includes('can you') ||
          content.includes('please') ||
          content.includes('i need') ||
          content.includes('i want') ||
          content.includes('tell me') ||
          (content.length < 40 && !content.includes('i can') && !content.includes('let me'))
        ) {
          botLikeUserCount++
        }
      }
    })
    
    // If we detect a pattern where roles seem swapped, invert them
    // Check if a significant portion of messages show swapped characteristics
    if (totalUserMessages > 0 && totalBotMessages > 0) {
      const userSwapRatio = totalUserMessages > 0 ? userLikeBotCount / totalUserMessages : 0
      const botSwapRatio = totalBotMessages > 0 ? botLikeUserCount / totalBotMessages : 0
      
      // If more than 50% of user messages look like bot, and more than 50% of bot messages look like user, swap
      if (userSwapRatio > 0.5 && botSwapRatio > 0.5) {
        shouldInvertRoles = true
      }
      // Or if one side is very clearly swapped (80%+)
      else if (userSwapRatio > 0.8 || botSwapRatio > 0.8) {
        shouldInvertRoles = true
      }
    }
  }
  
  // Invert roles if detected as swapped
  if (shouldInvertRoles && messages.length > 0) {
    messages.forEach((msg) => {
      // Only invert user and bot types, leave events alone
      if (msg.type === 'user') {
        msg.type = 'bot'
      } else if (msg.type === 'bot') {
        msg.type = 'user'
      }
    })
  }

  // Filter: Only keep messages that are explicitly user or bot (assistant)
  // Skip all events and messages without clear source
  const filteredMessages = messages.filter((msg) => {
    // Only show user and bot messages - skip everything else
    return msg.type === 'user' || msg.type === 'bot'
  })

  // Sort messages by timestamp
  filteredMessages.sort((a, b) => {
    const aTime = getTimestampValue(a.timestamp)
    const bTime = getTimestampValue(b.timestamp)
    if (!aTime || !bTime) return 0
    return aTime - bTime
  })

  return { messages: filteredMessages, metadata }
}

/**
 * Determines if an event message should be filtered out (not shown)
 * Filters technical/system events that aren't relevant to the conversation
 */
function shouldFilterEvent(content: string): boolean {
  if (!content) {
    return false
  }

  // Convert to string if it's not already (handles JSON stringified objects)
  const contentStr = typeof content === 'string' ? content : String(content)
  
  // Filter out organization/auth IDs and similar codes
  // These are typically long alphanumeric strings without spaces
  const trimmedContent = contentStr.trim()
  if (trimmedContent.length > 10 && trimmedContent.length < 50) {
    // Check if it's mostly alphanumeric with no spaces (likely an ID)
    if (/^[A-Z0-9_-]+$/.test(trimmedContent) && !trimmedContent.includes(' ')) {
      // But allow if it looks like a normal message (has lowercase letters or common words)
      if (!/[a-z]/.test(trimmedContent) && !trimmedContent.toLowerCase().includes('the') && !trimmedContent.toLowerCase().includes('and')) {
        return true
      }
    }
  }
  
  // Normalize the content - remove extra whitespace and convert to lowercase
  const contentNormalized = contentStr.replace(/\s+/g, ' ').trim().toLowerCase()

  // CRITICAL: Check for "pushing" and "citadel" together - this is the most important filter
  // This should catch "pushing NODE_EXECUTED event to citadel" and all variations
  // Check both normalized and original strings
  const hasPushing = contentNormalized.includes('pushing') || contentStr.includes('pushing') || contentStr.includes('Pushing')
  const hasCitadel = contentNormalized.includes('citadel') || contentStr.includes('citadel') || contentStr.includes('Citadel')
  const hasNodeExecuted = contentNormalized.includes('node_executed') || 
                          contentNormalized.includes('node executed') || 
                          contentNormalized.includes('nodeexecuted') ||
                          contentStr.includes('NODE_EXECUTED') ||
                          contentStr.includes('node_executed')
  
  if (hasPushing && (hasCitadel || hasNodeExecuted)) {
    return true
  }
  
  // Also check the original string (before normalization) for case-sensitive matches
  if (contentStr.includes('pushing') && (contentStr.includes('citadel') || contentStr.includes('NODE_EXECUTED'))) {
    return true
  }
  
  // Check for the exact phrase in any case variation
  if (contentStr.match(/pushing.*NODE_EXECUTED.*citadel/i) || 
      contentStr.match(/pushing.*node.*executed.*citadel/i)) {
    return true
  }
  
  // Also check for exact phrase matches (case insensitive)
  const exactPhrases = [
    'pushing node_executed event to citadel',
    'pushing node executed event to citadel',
    'pushing nodeexecuted event to citadel',
    'pushing node_executed to citadel',
    'pushing node executed to citadel',
    'pushing node_executed event',
    'pushing node executed event',
  ]
  
  for (const phrase of exactPhrases) {
    if (contentNormalized.includes(phrase.toLowerCase())) {
      return true
    }
  }

  // Filter patterns for technical/system events
  const filterPatterns = [
    'pushing.*event.*citadel',
    'pushing.*to citadel',
    'pushing.*citadel',
    'node_executed',
    'node executed',
    'tool call',
    'metrics chunk',
    'chunk created',
    'node.*executed',
    'executing node',
    'node run',
    'variable.*extracted',
    'intent.*identified',
    'hallucination.*detected',
    'loop.*detected',
    'voicemail.*detected',
    'bot.*detected',
    'user.*interest',
    'user.*sentiment',
    'instructions.*adherence',
    'variable extraction',
    'intent identification',
    'node loop',
    'node evaluation',
    'technical reason',
    'call_cost',
    'call_rate',
    'call_usage',
    'total_cost',
    'voice_agent_cost',
    'answered.*true',
    'answered.*false',
    'silent_call',
    'voicemail_reason',
    'bot_reason',
    'bot_technical_reason',
    'user_interest_reason',
    'user_sentiment_reason',
    'voicemail_technical_reason',
    'user_interest_technical_reason',
    'user_sentiment_technical_reason',
    'cx_voicemail_detected',
    'voicemail_detection_failed',
    'instructions_adherence_failed',
    'extraction_successful',
    'extraction_failed',
    'intent_not_found',
    'intent_wrongly_identified',
    'hallucinated',
    'hallucination_detected',
    'loop_detected',
    'adherence_passed',
    'adherence_failed',
    'missing_variables',
    'required_variables',
    'suspected_issue',
  ]

  // Check if content matches any filter pattern
  for (const pattern of filterPatterns) {
    try {
      const regex = new RegExp(pattern, 'i')
      if (regex.test(contentNormalized)) {
        return true
      }
    } catch (e) {
      // If regex fails, try simple string matching
      if (contentNormalized.includes(pattern.replace(/\.\*/g, ' ').replace(/[.*+?^${}()|[\]\\]/g, ''))) {
        return true
      }
    }
  }

  // Filter very short technical messages (likely system events)
  if (contentStr.length < 20 && (
    contentNormalized.includes('event') ||
    contentNormalized.includes('chunk') ||
    contentNormalized.includes('node') ||
    contentNormalized.includes('tool')
  )) {
    return true
  }

  return false
}

function parseMessagesArray(messages: unknown[]): ConversationMessage[] {
  const result: ConversationMessage[] = []

  for (const msg of messages) {
    if (!msg || typeof msg !== 'object') continue

    const msgObj = msg as Record<string, unknown>
    const timestamp = getTimestamp(msgObj)

    // Check for role/sender fields - prioritize sender field
    const sender = getStringValue(msgObj, ['sender', 'source'])
    const role = getStringValue(msgObj, ['role', 'from', 'type', 'messageType'])
    
    // Use sender if available, otherwise use role
    const identifier = sender || role
    const identifierLower = identifier?.toLowerCase() || ''

    // SKIP if no clear user/assistant identifier - only show messages with explicit source
    if (!identifier) {
      continue
    }

    // Only process if explicitly user or assistant - skip everything else
    let type: ConversationMessage['type'] | null = null
    
    // Only classify as user if explicitly user/human/customer
    if (
      identifierLower === 'user' ||
      identifierLower === 'human' ||
      identifierLower === 'customer'
    ) {
      type = 'user'
    } 
    // Only classify as bot if explicitly assistant/bot/agent/ai
    else if (
      identifierLower === 'assistant' ||
      identifierLower === 'bot' ||
      identifierLower === 'agent' ||
      identifierLower === 'ai'
    ) {
      type = 'bot'
    }
    
    // Skip if not user or assistant
    if (!type) {
      continue
    }

    let content = ''

    // Extract content from various possible fields
    content =
      getStringValue(msgObj, [
        'content',
        'text',
        'message',
        'body',
        'data',
        'value',
        'output',
        'response',
        'input',
        'user_message',
        'assistant_message',
        'userMessage',
        'assistantMessage',
      ]) || ''

    // If no content found, try to stringify the whole object
    if (!content && Object.keys(msgObj).length > 0) {
      // Try to find any string value in the object
      for (const [, val] of Object.entries(msgObj)) {
        if (typeof val === 'string' && val.trim().length > 0) {
          content = val.trim()
          break
        }
      }
      // If still no content, stringify the object
      if (!content) {
        content = JSON.stringify(msgObj, null, 2)
      }
    }

    // If still no content, skip (but allow empty strings if they're the only content)
    if (!content && Object.keys(msgObj).length === 0) continue

    // Filter out technical events at parse time - check before creating the message
    if (shouldFilterEvent(content)) {
      continue // Skip this message entirely
    }

    // Extract metadata (everything except common fields)
    const metadata: Record<string, unknown> = {}
    const excludeFields = [
      'role',
      'sender',
      'from',
      'type',
      'messageType',
      'content',
      'text',
      'message',
      'body',
      'data',
      'value',
      'output',
      'response',
      'timestamp',
      'created_at',
      'createdAt',
      'time',
      'timetoken',
      'date',
    ]

    for (const [key, value] of Object.entries(msgObj)) {
      if (!excludeFields.includes(key)) {
        metadata[key] = value
      }
    }

    result.push({
      id: `${timestamp || Date.now()}-${result.length}`,
      type,
      content,
      timestamp,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    })
  }

  return result
}

function parseTurnsArray(turns: unknown[]): ConversationMessage[] {
  const result: ConversationMessage[] = []

  for (const turn of turns) {
    if (!turn || typeof turn !== 'object') continue

    const turnObj = turn as Record<string, unknown>
    const timestamp = getTimestamp(turnObj)

    // Turns usually have user_input and bot_response
    // Also check for user/assistant fields directly
    if (turnObj.user_input || turnObj.userInput || turnObj.user) {
      const content =
        getStringValue(turnObj, ['user_input', 'userInput', 'user', 'user_message', 'userMessage']) ||
        ''
      if (content) {
        result.push({
          id: `${timestamp || Date.now()}-user-${result.length}`,
          type: 'user',
          content,
          timestamp,
          metadata: extractMetadata(turnObj, [
            'user_input',
            'userInput',
            'user',
            'user_message',
            'userMessage',
          ]),
        })
      }
    }

    if (
      turnObj.bot_response ||
      turnObj.botResponse ||
      turnObj.assistant_response ||
      turnObj.assistant
    ) {
      const content =
        getStringValue(turnObj, [
          'bot_response',
          'botResponse',
          'assistant_response',
          'assistant',
          'assistant_message',
          'assistantMessage',
          'output',
        ]) || ''
      if (content) {
        result.push({
          id: `${timestamp || Date.now()}-bot-${result.length}`,
          type: 'bot',
          content,
          timestamp,
          metadata: extractMetadata(turnObj, [
            'bot_response',
            'botResponse',
            'assistant_response',
            'assistant',
            'assistant_message',
            'assistantMessage',
            'output',
          ]),
        })
      }
    }

    // Skip events - only show user and assistant messages
    // if (turnObj.event || turnObj.events) {
    //   continue
    // }

    // Check if turn has role-based structure - only process if has clear user/assistant source
    const sender = getStringValue(turnObj, ['sender', 'source'])
    const role = getStringValue(turnObj, ['role', 'from', 'type'])
    const identifier = sender || role
    
    // SKIP if no clear identifier
    if (!identifier) {
      continue
    }
    
    const identifierLower = identifier.toLowerCase()
    const content = getStringValue(turnObj, ['content', 'text', 'message', 'body', 'data']) || ''
    
    // SKIP if no content
    if (!content) {
      continue
    }
    
    let type: ConversationMessage['type'] | null = null
    
    // Only classify as user if explicitly user/human/customer
    if (
      identifierLower === 'user' ||
      identifierLower === 'human' ||
      identifierLower === 'customer'
    ) {
      type = 'user'
    } 
    // Only classify as bot if explicitly assistant/bot/agent/ai
    else if (
      identifierLower === 'assistant' ||
      identifierLower === 'bot' ||
      identifierLower === 'agent' ||
      identifierLower === 'ai'
    ) {
      type = 'bot'
    }
    
    // SKIP if not user or assistant
    if (!type) {
      continue
    }

    result.push({
      id: `${timestamp || Date.now()}-${type}-${result.length}`,
      type,
      content,
      timestamp,
      metadata: extractMetadata(turnObj, ['role', 'sender', 'from', 'type', 'content', 'text', 'message', 'body', 'data']),
    })
  }

  return result
}

function parseChunksArray(chunks: unknown[]): ConversationMessage[] {
  // Chunks are similar to messages
  return parseMessagesArray(chunks)
}

function parseTranscript(transcript: unknown): ConversationMessage[] {
  if (!transcript || typeof transcript !== 'object') {
    return []
  }

  const transcriptObj = transcript as Record<string, unknown>

  // Transcript might be an array of messages
  if (Array.isArray(transcriptObj)) {
    return parseMessagesArray(transcriptObj)
  }

  // Or it might be an object with user/assistant arrays
  const result: ConversationMessage[] = []

  if (Array.isArray(transcriptObj.user)) {
    for (const userMsg of transcriptObj.user) {
      if (userMsg && typeof userMsg === 'object') {
        const msgObj = userMsg as Record<string, unknown>
        const content = getStringValue(msgObj, ['content', 'text', 'message', 'body', 'data']) || ''
        if (content) {
          result.push({
            id: `${getTimestamp(msgObj) || Date.now()}-user-${result.length}`,
            type: 'user',
            content,
            timestamp: getTimestamp(msgObj),
            metadata: extractMetadata(msgObj, ['content', 'text', 'message', 'body', 'data']),
          })
        }
      }
    }
  }

  if (Array.isArray(transcriptObj.assistant)) {
    for (const botMsg of transcriptObj.assistant) {
      if (botMsg && typeof botMsg === 'object') {
        const msgObj = botMsg as Record<string, unknown>
        const content = getStringValue(msgObj, ['content', 'text', 'message', 'body', 'data', 'output']) || ''
        if (content) {
          result.push({
            id: `${getTimestamp(msgObj) || Date.now()}-bot-${result.length}`,
            type: 'bot',
            content,
            timestamp: getTimestamp(msgObj),
            metadata: extractMetadata(msgObj, ['content', 'text', 'message', 'body', 'data', 'output']),
          })
        }
      }
    }
  }

  // Or it might have a nested structure with turns
  if (Array.isArray(transcriptObj.turns)) {
    result.push(...parseTurnsArray(transcriptObj.turns))
  }

  // Or it might be a flat array of message objects
  if (Array.isArray(transcriptObj.messages)) {
    result.push(...parseMessagesArray(transcriptObj.messages))
  }

  return result
}

function parseConversation(conversation: unknown): ConversationMessage[] {
  if (!conversation || typeof conversation !== 'object') {
    return []
  }

  const convObj = conversation as Record<string, unknown>

  // Conversation might be an array
  if (Array.isArray(convObj)) {
    return parseMessagesArray(convObj)
  }

  // Or it might have a structure with messages/turns
  if (Array.isArray(convObj.messages)) {
    return parseMessagesArray(convObj.messages)
  }

  if (Array.isArray(convObj.turns)) {
    return parseTurnsArray(convObj.turns)
  }

  // Or it might have user/assistant fields
  const result: ConversationMessage[] = []
  if (convObj.user && typeof convObj.user === 'string') {
    result.push({
      id: `${Date.now()}-user-0`,
      type: 'user',
      content: convObj.user,
      timestamp: getTimestamp(convObj),
    })
  }

  if (convObj.assistant && typeof convObj.assistant === 'string') {
    result.push({
      id: `${Date.now()}-bot-0`,
      type: 'bot',
      content: convObj.assistant,
      timestamp: getTimestamp(convObj),
    })
  }

  return result
}

function parseEventsArray(_events: unknown[]): ConversationMessage[] {
  // Skip all events - only show user and assistant messages
  return []
}

function getStringValue(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = obj[key]
    if (value !== undefined && value !== null) {
      if (typeof value === 'string') {
        return value
      }
      if (typeof value === 'object') {
        return JSON.stringify(value, null, 2)
      }
      return String(value)
    }
  }
  return null
}

function getTimestamp(obj: Record<string, unknown>): number | string | undefined {
  const timestampFields = ['timestamp', 'created_at', 'createdAt', 'time', 'timetoken', 'date']
  for (const field of timestampFields) {
    const value = obj[field]
    if (value !== undefined && value !== null) {
      return value as number | string
    }
  }
  return undefined
}

function getTimestampValue(timestamp?: number | string): number | null {
  if (!timestamp) return null
  if (typeof timestamp === 'number') return timestamp
  const parsed = Date.parse(timestamp)
  return isNaN(parsed) ? null : parsed
}

function extractMetadata(
  obj: Record<string, unknown>,
  excludeFields: string[],
): Record<string, unknown> | undefined {
  const metadata: Record<string, unknown> = {}
  const allExcludeFields = [
    ...excludeFields,
    'timestamp',
    'created_at',
    'createdAt',
    'time',
    'timetoken',
    'date',
  ]

  for (const [key, value] of Object.entries(obj)) {
    if (!allExcludeFields.includes(key)) {
      metadata[key] = value
    }
  }

  return Object.keys(metadata).length > 0 ? metadata : undefined
}

/**
 * Fallback function to extract messages from any object structure
 * This is more aggressive and tries to find message-like patterns
 */
function extractMessagesFromObject(obj: Record<string, unknown>): ConversationMessage[] {
  const result: ConversationMessage[] = []

  // Recursively search for message-like objects
  function searchForMessages(value: unknown, path: string[] = []): void {
    if (!value || typeof value !== 'object') return

    if (Array.isArray(value)) {
      // If it's an array, try to parse each item
      for (const item of value) {
        if (item && typeof item === 'object') {
          const itemObj = item as Record<string, unknown>
          const content = extractContentFromObject(itemObj)
          if (content) {
            // Prioritize sender field, then role
            const sender = getStringValue(itemObj, ['sender'])
            const role = getStringValue(itemObj, ['role', 'from', 'type', 'messageType'])
            const identifier = sender || role
            const identifierLower = identifier?.toLowerCase() || ''
            let type: ConversationMessage['type'] = 'event' // Default to event (center)

            // Only classify as user if explicitly user/human/customer
            if (
              identifierLower === 'user' ||
              identifierLower === 'human' ||
              identifierLower === 'customer'
            ) {
              type = 'user'
            } 
            // Only classify as bot if explicitly assistant/bot/agent/ai
            else if (
              identifierLower === 'assistant' ||
              identifierLower === 'bot' ||
              identifierLower === 'agent' ||
              identifierLower === 'ai'
            ) {
              type = 'bot'
            }
            
            // SKIP if not user or assistant - don't try to infer from field names
            if (!type) {
              return // Skip this item
            }

            result.push({
              id: `${getTimestamp(itemObj) || Date.now()}-${type}-${result.length}`,
              type,
              content,
              timestamp: getTimestamp(itemObj),
              metadata: extractMetadata(itemObj, ['content', 'text', 'message', 'body', 'data']),
            })
          }
        }
        searchForMessages(item, path)
      }
    } else {
      const objValue = value as Record<string, unknown>
      // Check if this object itself looks like a message
      const content = extractContentFromObject(objValue)
      if (content && path.length > 0) {
        // Only add if we found it in a nested structure
        const role = getStringValue(objValue, ['role', 'sender', 'source', 'from', 'type'])
        const roleLower = role?.toLowerCase() || ''
        
        // SKIP if no clear role/sender
        if (!role) {
          return
        }
        
        let type: ConversationMessage['type'] | null = null

        if (roleLower === 'user' || roleLower === 'human' || roleLower === 'customer') {
          type = 'user'
        } else if (roleLower === 'assistant' || roleLower === 'bot' || roleLower === 'agent' || roleLower === 'ai') {
          type = 'bot'
        }
        
        // SKIP if not user or assistant
        if (!type) {
          return
        }

        result.push({
          id: `${getTimestamp(objValue) || Date.now()}-${type}-${result.length}`,
          type,
          content,
          timestamp: getTimestamp(objValue),
        })
      }

      // Recursively search nested objects (but limit depth to avoid infinite loops)
      if (path.length < 5) {
        for (const [key, val] of Object.entries(objValue)) {
          // Skip known metadata fields
          if (
            !['call_cost', 'call_rate', 'total_cost', 'answered', 'bot_detected', 'user_interest', 'user_sentiment', 'node_evaluations'].includes(
              key,
            )
          ) {
            searchForMessages(val, [...path, key])
          }
        }
      }
    }
  }

  // Start searching from the root object
  searchForMessages(obj)

  return result
}

/**
 * Extract content from an object, trying multiple field names
 */
function extractContentFromObject(obj: Record<string, unknown>): string | null {
  // Try all possible content fields
  const contentFields = [
    'content',
    'text',
    'message',
    'body',
    'data',
    'value',
    'output',
    'response',
    'input',
    'user_message',
    'assistant_message',
    'userMessage',
    'assistantMessage',
    'user_input',
    'userInput',
    'bot_response',
    'botResponse',
    'assistant_response',
    'assistant',
    'user',
  ]

  for (const field of contentFields) {
    const value = obj[field]
    if (value !== undefined && value !== null) {
      if (typeof value === 'string' && value.trim().length > 0) {
        return value.trim()
      }
      if (typeof value === 'object') {
        const stringified = JSON.stringify(value, null, 2)
        if (stringified.length > 0 && stringified !== '{}' && stringified !== '[]') {
          return stringified
        }
      }
    }
  }

  // If no content field found, but object has string values, try to construct a message
  const stringValues: string[] = []
  for (const [key, value] of Object.entries(obj)) {
    if (
      typeof value === 'string' &&
      value.trim().length > 0 &&
      !['id', 'uuid', 'timestamp', 'created_at', 'createdAt', 'time', 'date'].includes(key)
    ) {
      stringValues.push(`${key}: ${value}`)
    }
  }

  if (stringValues.length > 0) {
    return stringValues.join('\n')
  }

  return null
}


