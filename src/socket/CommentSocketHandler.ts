import { Socket } from 'socket.io'

import { Blog, Chapter, Lesson, UserCourse } from '~/app/models'
import { ClientToServerEvents, InterServerEvents, ServerToClientEvents, SocketAck } from '~/types/socket.type'

const LESSON_COMMENTS_ROOM_PREFIX = 'lesson_comments:'
const BLOG_COMMENTS_ROOM_PREFIX = 'blog_comments:'

export const getLessonCommentsRoom = (lessonId: string) => `${LESSON_COMMENTS_ROOM_PREFIX}${lessonId}`
export const getBlogCommentsRoom = (blogId: string) => `${BLOG_COMMENTS_ROOM_PREFIX}${blogId}`

class CommentSocketHandler {
    private socket: Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents>

    constructor(socket: Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents>) {
        this.socket = socket

        this.socket.on('comment:join', this.handleJoin.bind(this))
        this.socket.on('comment:leave', this.handleLeave.bind(this))
    }

    private leavePreviousCommentRooms = (keepRoom?: string) => {
        for (const room of this.socket.rooms) {
            const isCommentRoom =
                room.startsWith(LESSON_COMMENTS_ROOM_PREFIX) || room.startsWith(BLOG_COMMENTS_ROOM_PREFIX)
            if (isCommentRoom && room !== keepRoom) {
                this.socket.leave(room)
            }
        }
    }

    private handleJoin = async (
        payload: { lesson_id?: string; blog_id?: string },
        callback?: (ack: SocketAck) => void,
    ) => {
        try {
            const { lesson_id, blog_id } = payload || {}

            if (blog_id && typeof blog_id === 'string') {
                const blog = await Blog.findByPk(blog_id, {
                    attributes: ['id'],
                })

                if (!blog) {
                    callback?.({ success: false, error: 'Không tìm thấy bài viết' })
                    return
                }

                const targetRoom = getBlogCommentsRoom(blog_id)
                this.leavePreviousCommentRooms(targetRoom)
                await this.socket.join(targetRoom)

                callback?.({ success: true, error: null })
                return
            }

            const currentUserId = this.socket.data.decoded?.sub as string | undefined

            if (!currentUserId) {
                callback?.({ success: false, error: 'Unauthorized' })
                return
            }

            if (!lesson_id || typeof lesson_id !== 'string') {
                callback?.({ success: false, error: 'Invalid lesson_id' })
                return
            }

            const lesson = await Lesson.findByPk(lesson_id, {
                include: [
                    {
                        model: Chapter,
                        as: 'chapter',
                        attributes: ['id', 'course_id'],
                    },
                ],
                attributes: ['id', 'chapter_id'],
            })

            const courseId = lesson?.chapter?.get('course_id')

            if (!lesson || !courseId) {
                callback?.({ success: false, error: 'Không tìm thấy bài học' })
                return
            }

            const joinedCourse = await UserCourse.findOne({
                where: {
                    user_id: currentUserId,
                    course_id: courseId,
                },
                attributes: ['id'],
            })

            if (!joinedCourse) {
                callback?.({ success: false, error: 'Bạn chưa đăng ký khóa học này' })
                return
            }

            const targetRoom = getLessonCommentsRoom(lesson_id)
            this.leavePreviousCommentRooms(targetRoom)
            await this.socket.join(targetRoom)

            callback?.({ success: true, error: null })
        } catch {
            callback?.({ success: false, error: 'Không thể tham gia phòng bình luận' })
        }
    }

    private handleLeave = (payload: { lesson_id?: string; blog_id?: string }) => {
        const { lesson_id, blog_id } = payload || {}

        if (blog_id && typeof blog_id === 'string') {
            this.socket.leave(getBlogCommentsRoom(blog_id))
        }

        if (lesson_id && typeof lesson_id === 'string') {
            this.socket.leave(getLessonCommentsRoom(lesson_id))
        }
    }
}

export default CommentSocketHandler
