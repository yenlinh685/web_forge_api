import crypto from 'crypto'

import { BadRequestError, NotFoundError } from '../errors/errors'
import { HeadObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { redisClient } from '~/config/redis'
import s3 from '~/config/s3'
import { type S3ContentType, type S3Folder } from '~/types/s3.type'
import handleServiceError from '~/utils/handleServiceError'

class S3Service {
    getUploadPresignedUrl = async ({
        folder,
        contentType,
        currentUserId,
    }: {
        folder: S3Folder
        contentType: S3ContentType
        currentUserId: string
    }) => {
        const extMap: Record<S3ContentType, string> = {
            'image/jpeg': 'jpg',
            'image/png': 'png',
            'image/webp': 'webp',
            'image/jpg': 'jpg',
            'image/gif': 'gif',
        }

        const ext = extMap[contentType]
        const key = `${folder}/${crypto.randomUUID()}.${ext}`

        try {
            const putPresignedUrl = await getSignedUrl(
                s3,
                new PutObjectCommand({
                    Bucket: process.env.S3_BUCKET_NAME,
                    Key: key,
                    ContentType: contentType,
                }),
                { expiresIn: Number(process.env.S3_PRESIGNED_URL_EXP) },
            )

            const uploadId = crypto.randomUUID()

            redisClient.set(
                `s3_upload_id:${uploadId}`,
                {
                    user_id: currentUserId,
                    object_key: key,
                },
                { EX: Number(process.env.S3_PRESIGNED_URL_EXP) },
            )

            return {
                presigned_url: putPresignedUrl,
                upload_id: uploadId,
            }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    verifyUploadId = async ({ uploadId, currentUserId }: { uploadId: string; currentUserId: string }) => {
        try {
            const uploadInfo = await redisClient.get(`s3_upload_id:${uploadId}`)

            if (!uploadInfo) {
                throw new BadRequestError({ message: 'Invalid or expired upload ID' })
            }

            if (uploadInfo.user_id !== currentUserId) {
                throw new BadRequestError({ message: 'Unauthorized access to upload ID' })
            }

            // check file exist in s3 bucket
            try {
                await s3.send(
                    new HeadObjectCommand({
                        Bucket: process.env.S3_BUCKET_NAME,
                        Key: uploadInfo.object_key,
                    }),
                )
            } catch (_) {
                throw new NotFoundError({ message: 'File not found on s3 bucket' })
            }

            return uploadInfo.object_key
        } catch (error) {
            return handleServiceError(error)
        } finally {
            await redisClient.del(`s3_upload_id:${uploadId}`)
        }
    }
}

export default new S3Service()
