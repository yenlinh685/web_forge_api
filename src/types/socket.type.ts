interface SocketAck {
    success: boolean
    error?: string | null
}

interface CommentRealtimePayload {
    lesson_id?: string
    blog_id?: string
    comment: Record<string, any>
}

interface CommentDeletedPayload {
    lesson_id?: string
    blog_id?: string
    comment_id: string
    parent_id: string | null
}

interface ServerToClientEvents {
    'comment:created': (payload: CommentRealtimePayload) => void
    'comment:updated': (payload: CommentRealtimePayload) => void
    'comment:deleted': (payload: CommentDeletedPayload) => void
    'notification:new': (payload: Record<string, any>) => void
}

interface ClientToServerEvents {
    'comment:join': (payload: { lesson_id?: string; blog_id?: string }, callback?: (ack: SocketAck) => void) => void
    'comment:leave': (payload: { lesson_id?: string; blog_id?: string }) => void
}

interface InterServerEvents {
    ping: () => void
}

export type {
    ClientToServerEvents,
    CommentDeletedPayload,
    CommentRealtimePayload,
    InterServerEvents,
    ServerToClientEvents,
    SocketAck,
}
