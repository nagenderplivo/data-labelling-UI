import type {
  ConversationTag,
  ConversationTagRecord,
  FlowRun,
  Org,
  SubmittedConversation,
} from '@/types'
import { apiRequest } from '@/lib/api-config'

const TAGS_STORAGE_KEY = 'conversation_tags'

export async function getOrgs(): Promise<Org[]> {
  const response = await apiRequest<Array<{
    id: string
    name: string
    authId: string
  }>>('/organizations')
  
  return response.map((item) => ({
    id: item.id,
    name: item.name,
    authId: item.authId,
  }))
}

export async function getFlowRuns(authId: string, includeSubmitted = false): Promise<FlowRun[]> {
  const response = await apiRequest<Array<{
    id: number
    createdAt: string
    updatedAt: string
    authId: string
    flowRunId: string
    flowId: string
    flowName: string
    channel: string
    status: string
    jsonUrl: string | null
  }>>(`/flow-runs?auth_id=${authId}&include_submitted=${includeSubmitted}&limit=100`)
  
  return response.map((item) => ({
    id: item.id,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    authId: item.authId,
    flowRunId: item.flowRunId,
    flowId: item.flowId,
    flowName: item.flowName,
    channel: item.channel,
    status: item.status,
    jsonUrl: item.jsonUrl || '',
  }))
}

export async function getConversationData(url: string): Promise<unknown> {
  if (!url) {
    throw new Error('No URL provided')
  }
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Failed to fetch conversation data: ${response.statusText}`)
  }
  const data = await response.json()

  // Sort conversation data by timestamp if it has messages/turns
  if (data && typeof data === 'object') {
    return sortConversationByTimestamp(data)
  }

  return data
}

function sortConversationByTimestamp(data: unknown): unknown {
  if (!data || typeof data !== 'object' || data === null) {
    return data
  }

  const dataObj = data as Record<string, unknown>

  // Check if it has messages, turns, or chunks array
  if (Array.isArray(dataObj.messages)) {
    const sorted = [...dataObj.messages].sort((a: unknown, b: unknown) => {
      const aTime = getTimestamp(a)
      const bTime = getTimestamp(b)
      if (!aTime || !bTime) return 0
      return aTime - bTime
    })
    return { ...dataObj, messages: sorted }
  }

  if (Array.isArray(dataObj.turns)) {
    const sorted = [...dataObj.turns].sort((a: unknown, b: unknown) => {
      const aTime = getTimestamp(a)
      const bTime = getTimestamp(b)
      if (!aTime || !bTime) return 0
      return aTime - bTime
    })
    return { ...dataObj, turns: sorted }
  }

  if (Array.isArray(dataObj.chunks)) {
    const sorted = [...dataObj.chunks].sort((a: unknown, b: unknown) => {
      const aTime = getTimestamp(a)
      const bTime = getTimestamp(b)
      if (!aTime || !bTime) return 0
      return aTime - bTime
    })
    return { ...dataObj, chunks: sorted }
  }

  return data
}

function getTimestamp(item: unknown): number | null {
  if (!item || typeof item !== 'object' || item === null) {
    return null
  }

  const obj = item as Record<string, unknown>

  // Try common timestamp fields
  const timestampFields = ['timestamp', 'created_at', 'createdAt', 'time', 'timetoken', 'date']
  for (const field of timestampFields) {
    if (obj[field]) {
      const value = obj[field]
      if (typeof value === 'number') {
        return value
      }
      if (typeof value === 'string') {
        const parsed = Date.parse(value)
        if (!isNaN(parsed)) {
          return parsed
        }
      }
    }
  }

  return null
}

export function getTags(): ConversationTagRecord[] {
  const stored = localStorage.getItem(TAGS_STORAGE_KEY)
  if (!stored) return []
  try {
    const tags = JSON.parse(stored) as ConversationTagRecord[]
    // Ensure backward compatibility - add marked field if missing
    return tags.map((tag) => ({
      ...tag,
      marked: tag.marked !== undefined ? tag.marked : true,
    }))
  } catch {
    return []
  }
}

export async function saveTag(tag: ConversationTag, flowRunUniqueId: number, _flowRunId?: string, _flowRun?: FlowRun): Promise<ConversationTagRecord> {
  // Tags are only stored in localStorage until submission
  // Only submitted conversations are saved to the backend
  const tags = getTags()
  // Use the unique numeric ID to ensure each flow run gets its own tag
  const existingIndex = tags.findIndex((t) => t.flowRunId === String(flowRunUniqueId))

  const newTag: ConversationTagRecord = {
    id: existingIndex >= 0 ? tags[existingIndex].id : crypto.randomUUID(),
    flowRunId: String(flowRunUniqueId), // Store the unique numeric ID
    tag,
    marked: true,
    createdAt: existingIndex >= 0 ? tags[existingIndex].createdAt : new Date().toISOString(),
  }

  if (existingIndex >= 0) {
    tags[existingIndex] = newTag
  } else {
    tags.push(newTag)
  }

  localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(tags))
  return newTag
}

export async function unmarkTag(flowRunUniqueId: number): Promise<void> {
  // Tags are only stored in localStorage until submission
  const tags = getTags()
  const filteredTags = tags.filter((t) => t.flowRunId !== String(flowRunUniqueId))
  localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(filteredTags))
}

export async function getTagForFlowRun(flowRunUniqueId: number, orgAuthId: string): Promise<ConversationTag | null> {
  // First check localStorage for pending tags
  const tags = getTags()
  const localTag = tags.find((t) => t.flowRunId === String(flowRunUniqueId))
  if (localTag) {
    return localTag.tag
  }
  
  // Check backend for submitted conversations
  try {
    const response = await apiRequest<{ tag: ConversationTag | null }>(
      `/conversation-validation/tags/${flowRunUniqueId}?org_auth_id=${orgAuthId}`
    )
    return response.tag
  } catch (error) {
    // If not found in backend, return null (not an error)
    return null
  }
}

export async function getMarkedFlowRunIds(): Promise<number[]> {
  // Marked flow runs are only stored in localStorage until submission
  const tags = getTags()
  return tags
    .filter((t) => t.marked !== false) // Include all tags where marked is true or undefined (for backward compatibility)
    .map((t) => Number(t.flowRunId))
    .filter((id) => !isNaN(id))
}



export async function submitMarkedConversations(
  flowRuns: FlowRun[],
  conversationDataMap: Map<number, unknown>,
): Promise<SubmittedConversation[]> {
  // Get marked tags from localStorage
  const markedIds = await getMarkedFlowRunIds()
  const markedRuns = flowRuns.filter((run) => markedIds.includes(run.id))
  
  if (markedRuns.length === 0) {
    throw new Error('No conversations marked for submission')
  }

  // Prepare submissions - only send to backend when submitting
  const submissions = markedRuns.map((flowRun) => {
    const tag = getTags().find((t) => Number(t.flowRunId) === flowRun.id)
    return {
      flow_run_unique_id: flowRun.id,
      tag: tag?.tag || 'other',
      org_auth_id: flowRun.authId,
      conversation_data: conversationDataMap.get(flowRun.id) || null,
    }
  })

  const response = await apiRequest<Array<{
    id: string
    flow_run_unique_id: number
    tag: ConversationTag
    org_auth_id: string
    conversation_data: unknown
    created_at: string
    updated_at: string
    flow_run?: {
      id: number
      flow_run_id: string
      flow_id: string
      flow_name: string
      channel: string
      status: string
      auth_id: string
      json_url: string | null
      created_at: string
      updated_at: string
    }
  }>>('/conversation-validation/submitted', {
    method: 'POST',
    body: JSON.stringify({ submissions }),
  })

  // Convert to UI format
  const submitted = response.map((item) => ({
    id: item.id,
    flowRunId: item.flow_run?.flow_run_id || markedRuns.find(r => r.id === item.flow_run_unique_id)?.flowRunId || String(item.flow_run_unique_id),
    flowRunUniqueId: item.flow_run_unique_id,
    tag: item.tag,
    orgAuthId: item.org_auth_id,
    flowRunData: item.flow_run ? {
      id: item.flow_run.id,
      flowRunId: item.flow_run.flow_run_id,
      flowId: item.flow_run.flow_id,
      flowName: item.flow_run.flow_name,
      channel: item.flow_run.channel,
      status: item.flow_run.status,
      authId: item.flow_run.auth_id,
      jsonUrl: item.flow_run.json_url || '',
      createdAt: item.flow_run.created_at,
      updatedAt: item.flow_run.updated_at,
    } : markedRuns.find(r => r.id === item.flow_run_unique_id) || {} as FlowRun,
    conversationData: item.conversation_data,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  }))

  // Clear tags after successful submission
  const tags = getTags()
  const remainingTags = tags.filter((t) => {
    const id = Number(t.flowRunId)
    return isNaN(id) || !submitted.some((s) => s.flowRunUniqueId === id)
  })
  localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(remainingTags))

  return submitted
}

export async function getSubmittedConversationsForOrg(
  orgAuthId: string,
): Promise<SubmittedConversation[]> {
  const response = await apiRequest<Array<{
    id: string
    flow_run_unique_id: number
    tag: ConversationTag
    org_auth_id: string
    conversation_data: unknown
    created_at: string
    updated_at: string
    flow_run?: {
      id: number
      flow_run_id: string
      flow_id: string
      flow_name: string
      channel: string
      status: string
      auth_id: string
      json_url: string | null
      created_at: string
      updated_at: string
    }
  }>>(`/conversation-validation/submitted?org_auth_id=${orgAuthId}`)
  
  // Convert to UI format
  return response.map((item) => ({
    id: item.id,
    flowRunId: item.flow_run?.flow_run_id || String(item.flow_run_unique_id),
    flowRunUniqueId: item.flow_run_unique_id,
    tag: item.tag,
    orgAuthId: item.org_auth_id,
    flowRunData: item.flow_run ? {
      id: item.flow_run.id,
      flowRunId: item.flow_run.flow_run_id,
      flowId: item.flow_run.flow_id,
      flowName: item.flow_run.flow_name,
      channel: item.flow_run.channel,
      status: item.flow_run.status,
      authId: item.flow_run.auth_id,
      jsonUrl: item.flow_run.json_url || '',
      createdAt: item.flow_run.created_at,
      updatedAt: item.flow_run.updated_at,
    } : {} as FlowRun,
    conversationData: item.conversation_data,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  }))
}

export async function unmarkSubmittedConversation(flowRunUniqueId: number, orgAuthId: string): Promise<void> {
  await apiRequest(`/conversation-validation/submitted/${flowRunUniqueId}?org_auth_id=${orgAuthId}`, {
    method: 'DELETE',
  })
}

export async function updateSubmittedConversationTag(
  flowRunUniqueId: number,
  newTag: ConversationTag,
  orgAuthId: string,
): Promise<SubmittedConversation> {
  const response = await apiRequest<{
    id: string
    flow_run_unique_id: number
    tag: ConversationTag
    org_auth_id: string
    conversation_data: unknown
    created_at: string
    updated_at: string
    flow_run?: {
      id: number
      flow_run_id: string
      flow_id: string
      flow_name: string
      channel: string
      status: string
      auth_id: string
      json_url: string | null
      created_at: string
      updated_at: string
    }
  }>(`/conversation-validation/submitted/${flowRunUniqueId}?org_auth_id=${orgAuthId}`, {
    method: 'PUT',
    body: JSON.stringify({ tag: newTag }),
  })
  
  return {
    id: response.id,
    flowRunId: response.flow_run?.flow_run_id || String(response.flow_run_unique_id),
    flowRunUniqueId: response.flow_run_unique_id,
    tag: response.tag,
    orgAuthId: response.org_auth_id,
    flowRunData: response.flow_run ? {
      id: response.flow_run.id,
      flowRunId: response.flow_run.flow_run_id,
      flowId: response.flow_run.flow_id,
      flowName: response.flow_run.flow_name,
      channel: response.flow_run.channel,
      status: response.flow_run.status,
      authId: response.flow_run.auth_id,
      jsonUrl: response.flow_run.json_url || '',
      createdAt: response.flow_run.created_at,
      updatedAt: response.flow_run.updated_at,
    } : {} as FlowRun,
    conversationData: response.conversation_data,
    createdAt: response.created_at,
    updatedAt: response.updated_at,
  }
}

