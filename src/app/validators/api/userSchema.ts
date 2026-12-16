import { z } from 'zod'

import { TypedRequest } from '~/app/validators/types/request.type'

export const getUserProfileByNicknameSchema = z.object({
    params: z.object({
        nickname: z.string().trim().min(1, { message: 'Vui lòng nhập nickname người dùng' }).max(100),
    }),
})

export const updateMeSchema = z.object({
    body: z.object({
        first_name: z
            .string({ error: 'Vui lòng nhập họ và tên đệm' })
            .trim()
            .max(60, { message: 'Họ và tên đệm tối đa 60 ký tự' }),
        last_name: z
            .string({ error: 'Vui lòng nhập tên' })
            .trim()
            .min(1, { message: 'Tên không được để trống' })
            .max(60, { message: 'Tên tối đa 60 ký tự' }),
        nickname: z
            .string({ error: 'Vui lòng nhập nickname' })
            .trim()
            .min(3, { message: 'Nickname phải có ít nhất 3 ký tự' })
            .max(40, { message: 'Nickname tối đa 40 ký tự' })
            .regex(/^[a-zA-Z0-9._-]+$/, {
                message: 'Nickname chỉ được chứa chữ cái không dấu, số và ký tự ., _, -',
            }),
        upload_id: z.uuidv4('upload_id phải là uuidv4 hợp lệ').optional().nullable(),
    }),
})

export const changeMyPasswordSchema = z
    .object({
        body: z.object({
            current_password: z
                .string({ error: 'Vui lòng nhập mật khẩu hiện tại' })
                .min(1, { message: 'Vui lòng nhập mật khẩu hiện tại' }),
            new_password: z
                .string({ error: 'Vui lòng nhập mật khẩu mới' })
                .min(6, { message: 'Mật khẩu mới phải chứa ít nhất 6 ký tự' })
                .max(100, { message: 'Mật khẩu mới tối đa 100 ký tự' }),
            confirm_password: z
                .string({ error: 'Vui lòng xác nhận mật khẩu mới' })
                .min(1, { message: 'Vui lòng xác nhận mật khẩu mới' }),
        }),
    })
    .superRefine((val, ctx) => {
        if (val.body.new_password !== val.body.confirm_password) {
            ctx.addIssue({
                code: 'custom',
                path: ['body', 'confirm_password'],
                message: 'Mật khẩu xác nhận không khớp',
            })
        }
    })

export type GetUserProfileByNicknameRequest = TypedRequest<
    any,
    z.infer<typeof getUserProfileByNicknameSchema>['params']
>
export type UpdateMeRequest = TypedRequest<z.infer<typeof updateMeSchema>['body']>
export type ChangeMyPasswordRequest = TypedRequest<z.infer<typeof changeMyPasswordSchema>['body']>
