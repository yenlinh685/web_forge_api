import { NextFunction, Response } from 'express'

import { responseData } from '../response/response'
import S3Service from '../services/S3Service'
import { GetS3PresignedUrlRequest } from '../validators/api/s3Schema'

class S3Controller {
    getUploadPresignedUrl = async (req: GetS3PresignedUrlRequest, res: Response, next: NextFunction) => {
        try {
            const files = req.body

            const decoded = req.decoded

            const presignedUrls = await S3Service.getUploadPresignedUrl({
                files,
                currentUserId: decoded.sub,
            })

            res.status(201).json(responseData(presignedUrls))
        } catch (error) {
            return next(error)
        }
    }
}

export default new S3Controller()
