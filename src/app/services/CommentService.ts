import { col, fn, Op, OrderItem, WhereOptions } from 'sequelize'

import { BadRequestError, ForBiddenError, NotFoundError, UnauthorizedError } from '../errors/errors'
import {
    Chapter,
    Comment,
    CommentMention,
    Course,
    Lesson,
    Notification,
    NotificationRecipient,
    User,
    UserCourse,
} from '../models'
import { GetCommentsCursor } from '../validators/api/commentSchema'
import { sequelize } from '~/config/database'
import SocketConfig from '~/config/socket'
import { getLessonCommentsRoom } from '~/socket/CommentSocketHandler'
import { decodeCursor, encodeCursor } from '~/utils/cursor'
import handleServiceError from '~/utils/handleServiceError'

const COMMENT_USER_ATTRIBUTES = [
    'id',
    'first_name',
    'last_name',
    'full_name',
    'nickname',
    'avatar_path',
    'avatar_url',
    'role',
]

class CommentService {
    private verifyLessonAccess = async (lessonId: string, currentUserId?: string) => {
        if (!currentUserId) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const lesson = await Lesson.findByPk(lessonId, {
            include: [
                {
                    model: Chapter,
                    as: 'chapter',
                    attributes: ['id', 'course_id'],
                    include: [
                        {
                            model: Course,
                            as: 'course',
                            attributes: ['id', 'slug', 'title'],
                        },
                    ],
                },
            ],
        })

        if (!lesson) {
            throw new NotFoundError({ message: 'Không tìm thấy bài học' })
        }

        const chapter = lesson.chapter as (Chapter & { course?: Course | null }) | null | undefined
        const courseId = chapter?.get('course_id')
        const courseSlug = chapter?.course?.get('slug') ?? ''

        if (!courseId) {
            throw new NotFoundError({ message: 'Không tìm thấy khóa học của bài học' })
        }

        const joinedCourse = await UserCourse.findOne({
            where: {
                user_id: currentUserId,
                course_id: courseId,
            },
            attributes: ['id'],
        })

        if (!joinedCourse) {
            throw new ForBiddenError({ message: 'Bạn chưa đăng ký khóa học này' })
        }

        return { lesson, courseId, courseSlug, currentUserId }
    }

    private getCommentInclude = () => [
        {
            model: User,
            as: 'user',
            attributes: COMMENT_USER_ATTRIBUTES,
        },
        {
            model: CommentMention,
            as: 'mentions',
            attributes: ['id', 'mentioned_user_id'],
            include: [
                {
                    model: User,
                    as: 'mentioned_user',
                    attributes: COMMENT_USER_ATTRIBUTES,
                },
            ],
        },
    ]

    private serializeComment = (comment: Comment, childrenCount: number) => ({
        ...comment.toJSON(),
        children_count: childrenCount,
    })

    private getChildrenCountMap = async (lessonId: string, parentIds: string[]) => {
        const countMap = new Map<string, number>()

        if (parentIds.length === 0) {
            return countMap
        }

        const countRows = (await Comment.findAll({
            where: {
                commentable_type: 'LESSON',
                commentable_id: lessonId,
                parent_id: {
                    [Op.in]: parentIds,
                },
            },
            attributes: ['parent_id', [fn('COUNT', col('id')), 'count']],
            group: ['parent_id'],
            raw: true,
        })) as unknown as Array<{ parent_id: string; count: string | number }>

        for (const row of countRows) {
            countMap.set(row.parent_id, Number(row.count))
        }

        return countMap
    }

    private emitSafe = (callback: () => void) => {
        try {
            callback()
        } catch {
            // Socket might not be initialized in isolated contexts
        }
    }

    private extractMentionNicknames = (markdown: string): string[] => {
        const regex = /\[@[^\]]+\]\(\/user\/([a-zA-Z0-9._-]+)\)/g
        const nicknames = new Set<string>()
        let match = regex.exec(markdown)

        while (match) {
            if (match[1]) {
                nicknames.add(match[1])
            }
            match = regex.exec(markdown)
        }

        return Array.from(nicknames)
    }

    private resolveValidMentionUserIds = async (mentionedUserIds: string[], content: string): Promise<string[]> => {
        const uniqueIds = Array.from(new Set(mentionedUserIds))
        const nicknames = this.extractMentionNicknames(content)

        if (uniqueIds.length === 0 && nicknames.length === 0) {
            return []
        }

        const orConditions: WhereOptions[] = []
        if (uniqueIds.length > 0) {
            orConditions.push({ id: { [Op.in]: uniqueIds } })
        }
        if (nicknames.length > 0) {
            orConditions.push({ nickname: { [Op.in]: nicknames } })
        }

        const existingUsers = await User.findAll({
            where: {
                is_active: true,
                is_blocked: false,
                [Op.or]: orConditions,
            },
            attributes: ['id'],
        })

        return existingUsers.map((u) => u.id)
    }

    private createAndEmitNotification = async ({
        actorId,
        recipientIds,
        type,
        actionText,
        lessonId,
        lessonTitle,
        courseSlug,
        commentId,
        parentId,
    }: {
        actorId: string
        recipientIds: string[]
        type: 'comment_mention' | 'comment_reply'
        actionText: string
        lessonId: string
        lessonTitle: string
        courseSlug: string
        commentId: string
        parentId: string | null
    }) => {
        const uniqueRecipientIds = Array.from(new Set(recipientIds)).filter((id) => id !== actorId)

        if (uniqueRecipientIds.length === 0) {
            return
        }

        const actor = await User.findByPk(actorId, {
            attributes: COMMENT_USER_ATTRIBUTES,
        })

        if (!actor) {
            return
        }

        const escapeMarkdown = (text: string) => text.replace(/([*_~`])/g, '\\$1')
        const actorDisplayName = escapeMarkdown(actor.full_name || actor.nickname || 'Ai đó')
        const safeLessonTitle = escapeMarkdown(lessonTitle)
        const prefix = `**${actorDisplayName}** ${actionText} **`
        const suffix = '**'
        const maxTitleLength = Math.max(10, 255 - prefix.length - suffix.length)
        const truncatedTitle =
            safeLessonTitle.length > maxTitleLength
                ? `${safeLessonTitle.slice(0, maxTitleLength - 3)}...`
                : safeLessonTitle
        const content = `${prefix}${truncatedTitle}${suffix}`

        const metadata = {
            type,
            course_slug: courseSlug,
            lesson_id: lessonId,
            comment_id: commentId,
            parent_id: parentId,
        }

        const { notification, recipients } = await sequelize.transaction(async (t) => {
            const createdNotification = await Notification.create(
                {
                    actor_id: actorId,
                    content,
                    metadata,
                },
                { transaction: t },
            )

            const createdRecipients = await NotificationRecipient.bulkCreate(
                uniqueRecipientIds.map((recipientId) => ({
                    notification_id: createdNotification.id,
                    recipient_id: recipientId,
                    is_read: false,
                    is_seen: false,
                    seen_at: null,
                    read_at: null,
                })),
                { transaction: t },
            )

            return { notification: createdNotification, recipients: createdRecipients }
        })

        const actorJson = actor.toJSON()
        const notificationJson = notification.toJSON()

        this.emitSafe(() => {
            const io = SocketConfig.getIO()

            for (const recipient of recipients) {
                io.to(`user:${recipient.recipient_id}`).emit('notification:new', {
                    ...notificationJson,
                    metadata,
                    actor: actorJson,
                    recipient: recipient.toJSON(),
                })
            }
        })
    }

    private notifyMentionedUsers = async ({
        actorId,
        mentionedUserIds,
        lessonId,
        lessonTitle,
        courseSlug,
        commentId,
        parentId,
    }: {
        actorId: string
        mentionedUserIds: string[]
        lessonId: string
        lessonTitle: string
        courseSlug: string
        commentId: string
        parentId: string | null
    }) => {
        await this.createAndEmitNotification({
            actorId,
            recipientIds: mentionedUserIds,
            type: 'comment_mention',
            actionText: 'đã nhắc đến bạn trong bình luận ở bài',
            lessonId,
            lessonTitle,
            courseSlug,
            commentId,
            parentId,
        })
    }

    getComments = async ({
        lessonId,
        parentId = null,
        limit = 15,
        cursor,
        currentUserId,
    }: {
        lessonId: string
        parentId?: string | null
        limit?: number
        cursor?: string
        currentUserId?: string
    }) => {
        try {
            await this.verifyLessonAccess(lessonId, currentUserId)

            const isRepliesLevel = Boolean(parentId)
            const baseWhere: WhereOptions = {
                commentable_type: 'LESSON',
                commentable_id: lessonId,
                parent_id: parentId ?? null,
            }

            let whereConditions: WhereOptions = { ...baseWhere }
            const order: OrderItem[] = isRepliesLevel ? [['id', 'ASC']] : [['id', 'DESC']]

            if (cursor) {
                const { last_id } = decodeCursor<GetCommentsCursor>(cursor)

                whereConditions = {
                    ...baseWhere,
                    id: isRepliesLevel ? { [Op.gt]: last_id } : { [Op.lt]: last_id },
                }
            }

            const [rows, totalCount] = await Promise.all([
                Comment.findAll({
                    where: whereConditions,
                    include: this.getCommentInclude(),
                    limit: limit + 1,
                    order,
                }),
                Comment.count({
                    where: baseWhere,
                }),
            ])

            const hasNextPage = rows.length > limit
            const pageItems = hasNextPage ? rows.slice(0, limit) : rows
            const itemIds = pageItems.map((item) => item.id)

            const childrenCountMap = await this.getChildrenCountMap(lessonId, itemIds)

            const comments = pageItems.map((item) => this.serializeComment(item, childrenCountMap.get(item.id) ?? 0))
            const lastItem = pageItems[pageItems.length - 1]
            const nextCursor =
                hasNextPage && lastItem ? encodeCursor<GetCommentsCursor>({ last_id: lastItem.id }) : null

            return { comments, nextCursor, totalCount }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    createComment = async ({
        lessonId,
        parentId = null,
        content,
        mentionedUserIds = [],
        currentUserId,
    }: {
        lessonId: string
        parentId?: string | null
        content: string
        mentionedUserIds?: string[]
        currentUserId?: string
    }) => {
        try {
            const { lesson, courseSlug, currentUserId: userId } = await this.verifyLessonAccess(lessonId, currentUserId)

            let parentCommentAuthorId: string | null = null

            if (parentId) {
                const parentComment = await Comment.findOne({
                    where: {
                        id: parentId,
                        commentable_type: 'LESSON',
                        commentable_id: lessonId,
                    },
                    attributes: ['id', 'user_id'],
                })

                if (!parentComment) {
                    throw new BadRequestError({ message: 'Bình luận cha không tồn tại trong bài học này' })
                }

                parentCommentAuthorId = parentComment.user_id
            }

            const validMentionUserIds = await this.resolveValidMentionUserIds(mentionedUserIds, content)

            const createdComment = await sequelize.transaction(async (t) => {
                const comment = await Comment.create(
                    {
                        commentable_type: 'LESSON',
                        commentable_id: lessonId,
                        user_id: userId,
                        parent_id: parentId ?? null,
                        content: content.trim(),
                    },
                    { transaction: t },
                )

                if (validMentionUserIds.length > 0) {
                    await CommentMention.bulkCreate(
                        validMentionUserIds.map((mentionedUserId) => ({
                            comment_id: comment.id,
                            mentioned_user_id: mentionedUserId,
                        })),
                        { transaction: t, ignoreDuplicates: true },
                    )
                }

                return comment
            })

            const fullComment = await Comment.findByPk(createdComment.id, {
                include: this.getCommentInclude(),
            })

            if (!fullComment) {
                throw new NotFoundError({ message: 'Không tìm thấy bình luận vừa tạo' })
            }

            const serialized = this.serializeComment(fullComment, 0)

            this.emitSafe(() => {
                const io = SocketConfig.getIO()
                io.to(getLessonCommentsRoom(lessonId)).emit('comment:created', {
                    lesson_id: lessonId,
                    comment: serialized,
                })
            })

            const mentionNotifyIds = validMentionUserIds.filter((id) => id !== userId)
            const shouldNotifyParentAuthor =
                Boolean(parentCommentAuthorId) &&
                parentCommentAuthorId !== userId &&
                !mentionNotifyIds.includes(parentCommentAuthorId!)

            if (mentionNotifyIds.length > 0) {
                await this.notifyMentionedUsers({
                    actorId: userId,
                    mentionedUserIds: mentionNotifyIds,
                    lessonId,
                    lessonTitle: lesson.title,
                    courseSlug,
                    commentId: fullComment.id,
                    parentId: fullComment.parent_id ?? null,
                })
            }

            if (shouldNotifyParentAuthor && parentCommentAuthorId) {
                await this.createAndEmitNotification({
                    actorId: userId,
                    recipientIds: [parentCommentAuthorId],
                    type: 'comment_reply',
                    actionText: 'đã phản hồi bình luận của bạn ở bài',
                    lessonId,
                    lessonTitle: lesson.title,
                    courseSlug,
                    commentId: fullComment.id,
                    parentId: fullComment.parent_id ?? null,
                })
            }

            return serialized
        } catch (error) {
            return handleServiceError(error)
        }
    }

    updateComment = async ({
        lessonId,
        commentId,
        content,
        mentionedUserIds,
        currentUserId,
    }: {
        lessonId: string
        commentId: string
        content: string
        mentionedUserIds?: string[]
        currentUserId?: string
    }) => {
        try {
            const { lesson, courseSlug, currentUserId: userId } = await this.verifyLessonAccess(lessonId, currentUserId)

            const comment = await Comment.findOne({
                where: {
                    id: commentId,
                    commentable_type: 'LESSON',
                    commentable_id: lessonId,
                },
                include: [
                    {
                        model: CommentMention,
                        as: 'mentions',
                        attributes: ['id', 'mentioned_user_id'],
                    },
                ],
            })

            if (!comment) {
                throw new NotFoundError({ message: 'Không tìm thấy bình luận' })
            }

            if (comment.user_id !== userId) {
                throw new ForBiddenError({ message: 'Bạn không có quyền chỉnh sửa bình luận này' })
            }

            const existingMentionIds = new Set((comment.mentions ?? []).map((m) => m.mentioned_user_id))
            let newlyAddedMentionIds: string[] = []

            if (mentionedUserIds !== undefined) {
                const validMentionIds = await this.resolveValidMentionUserIds(mentionedUserIds, content)

                newlyAddedMentionIds = validMentionIds.filter((id) => !existingMentionIds.has(id))

                await sequelize.transaction(async (t) => {
                    await comment.update({ content: content.trim() }, { transaction: t })

                    await CommentMention.destroy({
                        where: {
                            comment_id: comment.id,
                        },
                        transaction: t,
                    })

                    if (validMentionIds.length > 0) {
                        await CommentMention.bulkCreate(
                            validMentionIds.map((mentionedUserId) => ({
                                comment_id: comment.id,
                                mentioned_user_id: mentionedUserId,
                            })),
                            { transaction: t, ignoreDuplicates: true },
                        )
                    }
                })
            } else {
                await comment.update({ content: content.trim() })
            }

            const [updatedComment, childrenCountMap] = await Promise.all([
                Comment.findByPk(comment.id, {
                    include: this.getCommentInclude(),
                }),
                this.getChildrenCountMap(lessonId, [comment.id]),
            ])

            if (!updatedComment) {
                throw new NotFoundError({ message: 'Không tìm thấy bình luận' })
            }

            const serialized = this.serializeComment(updatedComment, childrenCountMap.get(comment.id) ?? 0)

            this.emitSafe(() => {
                const io = SocketConfig.getIO()
                io.to(getLessonCommentsRoom(lessonId)).emit('comment:updated', {
                    lesson_id: lessonId,
                    comment: serialized,
                })
            })

            if (newlyAddedMentionIds.length > 0) {
                await this.notifyMentionedUsers({
                    actorId: userId,
                    mentionedUserIds: newlyAddedMentionIds,
                    lessonId,
                    lessonTitle: lesson.title,
                    courseSlug,
                    commentId: updatedComment.id,
                    parentId: updatedComment.parent_id ?? null,
                })
            }

            return serialized
        } catch (error) {
            return handleServiceError(error)
        }
    }

    deleteComment = async ({
        lessonId,
        commentId,
        currentUserId,
    }: {
        lessonId: string
        commentId: string
        currentUserId?: string
    }) => {
        try {
            const { currentUserId: userId } = await this.verifyLessonAccess(lessonId, currentUserId)

            const [comment, currentUser] = await Promise.all([
                Comment.findOne({
                    where: {
                        id: commentId,
                        commentable_type: 'LESSON',
                        commentable_id: lessonId,
                    },
                }),
                User.findByPk(userId, {
                    attributes: ['id', 'role'],
                }),
            ])

            if (!comment) {
                throw new NotFoundError({ message: 'Không tìm thấy bình luận' })
            }

            if (comment.user_id !== userId && currentUser?.role !== 'admin') {
                throw new ForBiddenError({ message: 'Bạn không có quyền xóa bình luận này' })
            }

            const parentId = comment.parent_id ?? null

            await comment.destroy()

            this.emitSafe(() => {
                const io = SocketConfig.getIO()
                io.to(getLessonCommentsRoom(lessonId)).emit('comment:deleted', {
                    lesson_id: lessonId,
                    comment_id: commentId,
                    parent_id: parentId,
                })
            })
        } catch (error) {
            return handleServiceError(error)
        }
    }

    getMentionCandidates = async ({
        lessonId,
        query = '',
        currentUserId,
    }: {
        lessonId: string
        query?: string
        currentUserId?: string
    }) => {
        try {
            const { courseId, currentUserId: userId } = await this.verifyLessonAccess(lessonId, currentUserId)

            const trimmedQuery = query.trim()

            const courseMemberRows = await UserCourse.findAll({
                where: {
                    course_id: courseId,
                    user_id: {
                        [Op.ne]: userId,
                    },
                },
                attributes: ['user_id'],
                raw: true,
            })

            const enrolledUserIds = courseMemberRows.map((row) => row.user_id)

            const searchFilter: WhereOptions = trimmedQuery
                ? {
                      [Op.or]: [
                          { nickname: { [Op.like]: `%${trimmedQuery}%` } },
                          { first_name: { [Op.like]: `%${trimmedQuery}%` } },
                          { last_name: { [Op.like]: `%${trimmedQuery}%` } },
                      ],
                  }
                : {}

            const scopeFilter: WhereOptions =
                enrolledUserIds.length > 0
                    ? {
                          [Op.or]: [{ id: { [Op.in]: enrolledUserIds } }, { role: 'admin' }],
                      }
                    : { role: 'admin' }

            const users = await User.findAll({
                where: {
                    id: {
                        [Op.ne]: userId,
                    },
                    is_active: true,
                    is_blocked: false,
                    [Op.and]: [scopeFilter, searchFilter],
                },
                attributes: COMMENT_USER_ATTRIBUTES,
                limit: 8,
                order: [
                    ['role', 'ASC'],
                    ['first_name', 'ASC'],
                ],
            })

            return users.map((u) => ({
                id: u.id,
                full_name: u.full_name || u.nickname,
                nickname: u.nickname,
                avatar_url: u.avatar_url,
                role: u.role,
            }))
        } catch (error) {
            return handleServiceError(error)
        }
    }
}

export default new CommentService()
