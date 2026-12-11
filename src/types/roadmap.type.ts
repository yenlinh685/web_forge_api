export const ROADMAP_STATUS = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const
export type RoadmapStatus = (typeof ROADMAP_STATUS)[number]

export const CHECKPOINT_NODE_TYPE = ['CORE', 'MILESTONE', 'PROJECT', 'CAPSTONE'] as const
export type CheckpointNodeType = (typeof CHECKPOINT_NODE_TYPE)[number]

export type CheckpointProgressStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED'

export interface CheckpointExternalLink {
    label: string
    url: string
}

export interface CheckpointResources {
    skills?: string[]
    deliverables?: string[]
    external_links?: CheckpointExternalLink[]
}
