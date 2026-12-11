import { z } from 'zod'

import { TypedRequest } from '../types/request.type'
import { COURSE_LEVELS } from '~/types/course.type'
import { CHECKPOINT_NODE_TYPE, ROADMAP_STATUS } from '~/types/roadmap.type'

const checkpointResourcesSchema = z
    .object({
        skills: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
        deliverables: z.array(z.string().trim().min(1).max(255)).max(20).optional(),
        external_links: z
            .array(
                z.object({
                    label: z.string().trim().min(1, { message: 'Nhãn liên kết không được để trống' }).max(100),
                    url: z.url({ message: 'URL tài liệu không hợp lệ' }).max(500),
                }),
            )
            .max(15)
            .optional(),
    })
    .nullable()
    .optional()

export const getRoadmapsSchema = z.object({
    query: z.object({
        include_all: z.enum(['true', 'false']).optional(),
        status: z.enum(ROADMAP_STATUS, { error: 'Trạng thái lộ trình không hợp lệ' }).optional(),
        q: z.string().trim().max(255).optional(),
    }),
})

export const getRoadmapBySlugSchema = z.object({
    params: z.object({
        slug: z.string({ error: 'Vui lòng nhập slug lộ trình' }).trim().min(1, {
            message: 'Slug lộ trình không được để trống',
        }),
    }),
})

export const createRoadmapSchema = z.object({
    body: z.object({
        title: z
            .string({ error: 'Tiêu đề lộ trình không được để trống' })
            .trim()
            .min(1, { message: 'Tiêu đề lộ trình không được để trống' })
            .max(255, { message: 'Tiêu đề lộ trình tối đa 255 ký tự' }),
        slug: z.string().trim().min(1).max(255).optional(),
        subtitle: z.string().trim().max(255).nullable().optional(),
        description: z.string().trim().nullable().optional(),
        icon_name: z.string().trim().max(64).nullable().optional(),
        accent_color: z.string().trim().max(32).nullable().optional(),
        estimated_duration: z.string().trim().max(100).nullable().optional(),
        status: z.enum(ROADMAP_STATUS, { error: 'Trạng thái lộ trình không hợp lệ' }).optional(),
        sort_order: z.coerce.number().int().min(0).optional(),
    }),
})

export const updateRoadmapSchema = z.object({
    params: z.object({
        roadmap_id: z.uuidv7({ error: 'roadmap_id phải là uuidv7 hợp lệ' }),
    }),
    body: z
        .object({
            title: z.string().trim().min(1, { message: 'Tiêu đề lộ trình không được để trống' }).max(255).optional(),
            slug: z.string().trim().min(1, { message: 'Slug không được để trống' }).max(255).optional(),
            subtitle: z.string().trim().max(255).nullable().optional(),
            description: z.string().trim().nullable().optional(),
            icon_name: z.string().trim().max(64).nullable().optional(),
            accent_color: z.string().trim().max(32).nullable().optional(),
            estimated_duration: z.string().trim().max(100).nullable().optional(),
            status: z.enum(ROADMAP_STATUS, { error: 'Trạng thái lộ trình không hợp lệ' }).optional(),
            sort_order: z.coerce.number().int().min(0).optional(),
        })
        .refine((data) => Object.values(data).some((val) => val !== undefined), {
            message: 'Cần ít nhất một trường để cập nhật lộ trình',
        }),
})

export const deleteRoadmapSchema = z.object({
    params: z.object({
        roadmap_id: z.uuidv7({ error: 'roadmap_id phải là uuidv7 hợp lệ' }),
    }),
})

export const createCheckpointSchema = z.object({
    params: z.object({
        roadmap_id: z.uuidv7({ error: 'roadmap_id phải là uuidv7 hợp lệ' }),
    }),
    body: z.object({
        title: z
            .string({ error: 'Tiêu đề checkpoint không được để trống' })
            .trim()
            .min(1, { message: 'Tiêu đề checkpoint không được để trống' })
            .max(255, { message: 'Tiêu đề checkpoint tối đa 255 ký tự' }),
        summary: z.string().trim().max(500).nullable().optional(),
        detail: z.string().trim().nullable().optional(),
        phase_label: z.string().trim().max(100).nullable().optional(),
        level: z.enum(COURSE_LEVELS, { error: 'Cấp độ không hợp lệ' }).optional(),
        node_type: z.enum(CHECKPOINT_NODE_TYPE, { error: 'Loại checkpoint không hợp lệ' }).optional(),
        estimated_hours: z.coerce.number().int().min(0).max(5000).nullable().optional(),
        resources: checkpointResourcesSchema,
        sort_order: z.coerce.number().int().min(0).optional(),
        is_optional: z.boolean().optional(),
    }),
})

export const updateCheckpointSchema = z.object({
    params: z.object({
        roadmap_id: z.uuidv7({ error: 'roadmap_id phải là uuidv7 hợp lệ' }),
        checkpoint_id: z.uuidv7({ error: 'checkpoint_id phải là uuidv7 hợp lệ' }),
    }),
    body: z
        .object({
            title: z.string().trim().min(1, { message: 'Tiêu đề checkpoint không được để trống' }).max(255).optional(),
            summary: z.string().trim().max(500).nullable().optional(),
            detail: z.string().trim().nullable().optional(),
            phase_label: z.string().trim().max(100).nullable().optional(),
            level: z.enum(COURSE_LEVELS, { error: 'Cấp độ không hợp lệ' }).optional(),
            node_type: z.enum(CHECKPOINT_NODE_TYPE, { error: 'Loại checkpoint không hợp lệ' }).optional(),
            estimated_hours: z.coerce.number().int().min(0).max(5000).nullable().optional(),
            resources: checkpointResourcesSchema,
            sort_order: z.coerce.number().int().min(0).optional(),
            is_optional: z.boolean().optional(),
        })
        .refine((data) => Object.values(data).some((val) => val !== undefined), {
            message: 'Cần ít nhất một trường để cập nhật checkpoint',
        }),
})

export const deleteCheckpointSchema = z.object({
    params: z.object({
        roadmap_id: z.uuidv7({ error: 'roadmap_id phải là uuidv7 hợp lệ' }),
        checkpoint_id: z.uuidv7({ error: 'checkpoint_id phải là uuidv7 hợp lệ' }),
    }),
})

export const reorderCheckpointsSchema = z.object({
    params: z.object({
        roadmap_id: z.uuidv7({ error: 'roadmap_id phải là uuidv7 hợp lệ' }),
    }),
    body: z.object({
        ordered_ids: z
            .array(z.uuidv7({ error: 'Danh sách checkpoint phải chứa uuidv7 hợp lệ' }))
            .min(1, { message: 'Danh sách sắp xếp không được để trống' }),
    }),
})

export const syncCheckpointCoursesSchema = z.object({
    params: z.object({
        roadmap_id: z.uuidv7({ error: 'roadmap_id phải là uuidv7 hợp lệ' }),
        checkpoint_id: z.uuidv7({ error: 'checkpoint_id phải là uuidv7 hợp lệ' }),
    }),
    body: z.object({
        courses: z.array(
            z.object({
                course_id: z.uuidv7({ error: 'course_id phải là uuidv7 hợp lệ' }),
                sort_order: z.coerce.number().int().min(0).optional(),
                is_required: z.boolean().optional(),
                note: z.string().trim().max(255).nullable().optional(),
            }),
        ),
    }),
})

export type GetRoadmapsRequest = TypedRequest<any, any, z.infer<typeof getRoadmapsSchema>['query']>
export type GetRoadmapBySlugRequest = TypedRequest<any, z.infer<typeof getRoadmapBySlugSchema>['params']>
export type CreateRoadmapRequest = TypedRequest<z.infer<typeof createRoadmapSchema>['body']>
export type UpdateRoadmapRequest = TypedRequest<
    z.infer<typeof updateRoadmapSchema>['body'],
    z.infer<typeof updateRoadmapSchema>['params']
>
export type DeleteRoadmapRequest = TypedRequest<any, z.infer<typeof deleteRoadmapSchema>['params']>
export type CreateCheckpointRequest = TypedRequest<
    z.infer<typeof createCheckpointSchema>['body'],
    z.infer<typeof createCheckpointSchema>['params']
>
export type UpdateCheckpointRequest = TypedRequest<
    z.infer<typeof updateCheckpointSchema>['body'],
    z.infer<typeof updateCheckpointSchema>['params']
>
export type DeleteCheckpointRequest = TypedRequest<any, z.infer<typeof deleteCheckpointSchema>['params']>
export type ReorderCheckpointsRequest = TypedRequest<
    z.infer<typeof reorderCheckpointsSchema>['body'],
    z.infer<typeof reorderCheckpointsSchema>['params']
>
export type SyncCheckpointCoursesRequest = TypedRequest<
    z.infer<typeof syncCheckpointCoursesSchema>['body'],
    z.infer<typeof syncCheckpointCoursesSchema>['params']
>
