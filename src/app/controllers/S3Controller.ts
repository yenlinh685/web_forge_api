import { NextFunction, Response } from 'express'

import { responseData } from '../response/response'
import S3Service from '../services/S3Service'
import { GetS3PresignedUrlRequest } from '../validators/api/s3Schema'

class S3Controller {
    getUploadPresignedUrl = async (req: GetS3PresignedUrlRequest, res: Response, next: NextFunction) => {
        try {
            const { folder, content_type } = req.body

            const decoded = req.decoded

            const { presigned_url, upload_id } = await S3Service.getUploadPresignedUrl({
                folder,
                contentType: content_type,
                currentUserId: decoded.sub,
            })

            res.json(
                responseData({
                    presigned_url,
                    upload_id,
                }),
            )
        } catch (error) {
            return next(error)
        }
    }
}

export default new S3Controller()
