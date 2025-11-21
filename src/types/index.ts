export type ConversationTag = 'valid' | 'invalid' | 'other'

export interface Org {
  id: string
  name: string
  authId: string
}

export interface FlowRun {
  id: number
  createdAt: string
  updatedAt: string
  authId: string
  flowRunId: string
  flowId: string
  flowName: string
  channel: string
  status: string
  jsonUrl: string
}

export interface ConversationTagRecord {
  id: string
  flowRunId: string
  tag: ConversationTag
  marked: boolean
  createdAt: string
}

export interface SubmittedConversation {
  id: string
  flowRunId: string
  flowRunUniqueId: number
  tag: ConversationTag
  orgAuthId: string
  flowRunData: FlowRun
  conversationData: unknown
  createdAt: string
  updatedAt: string
}

export interface ConversationData {
  callCost?: number
  callRate?: number
  callUsage?: number
  totalCost?: number
  voiceAgentCost?: number
  voiceAgentRate?: number
  voiceAgentUsage?: number
  answered?: boolean
  botDetected?: boolean
  userInterest?: string
  userSentiment?: string
  nodeEvaluations?: Array<{
    nodeName: string
    nodeUuid: string
    nodeLoop?: { loopDetected: boolean; reason: string }
    hallucination?: { hallucinated: boolean; reason: string }
    variableExtraction?: { extractionSuccessful: boolean; reason: string }
    intentIdentification?: { intentNotFound: boolean; reason: string }
    instructionsAdherence?: { adherencePassed: boolean; reason: string }
  }>
  [key: string]: unknown
}

