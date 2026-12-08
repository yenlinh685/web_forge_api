import {
    CreateBucketCommand,
    HeadBucketCommand,
    PutBucketCorsCommand,
    PutBucketPolicyCommand,
    S3Client,
} from '@aws-sdk/client-s3'

const s3 = new S3Client({
    endpoint: process.env.S3_ENDPOINT || 'http://localhost:9000',
    region: process.env.S3_REGION || 'us-east-1',

    // required for self-hosted S3-compatible storage
    forcePathStyle: true,
    // Tránh AWS SDK tự chèn checksum CRC32 mặc định vào presigned URL khi upload từ trình duyệt
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',

    credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID || 's3_access_key',
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || 's3_secret_access_key',
    },
})

export const initializeBucket = async () => {
    const BUCKET_NAME = process.env.S3_BUCKET_NAME || 'h-nine-n'

    try {
        await s3.send(
            new HeadBucketCommand({
                Bucket: BUCKET_NAME,
            }),
        )

        console.log('\x1b[36m%s\x1b[0m', `==>>>>>Bucket ${BUCKET_NAME} already exists!!!`)
    } catch (_) {
        console.log('\x1b[33m%s\x1b[0m', `==>>>>>Creating bucket ${BUCKET_NAME}!!!`)

        await s3.send(
            new CreateBucketCommand({
                Bucket: BUCKET_NAME,
            }),
        )

        console.log('\x1b[36m%s\x1b[0m', `==>>>>>Bucket ${BUCKET_NAME} created successfully!!!`)
    }

    // Cấu hình CORS và quyền đọc công khai (GetObject) cho bucket để trình duyệt upload và hiển thị ảnh không bị chặn
    try {
        await s3.send(
            new PutBucketCorsCommand({
                Bucket: BUCKET_NAME,
                CORSConfiguration: {
                    CORSRules: [
                        {
                            AllowedOrigins: ['http://localhost:3000', 'https://h9n.dev'],
                            AllowedMethods: ['GET', 'PUT', 'POST', 'DELETE', 'HEAD'],
                            AllowedHeaders: ['*'],
                            ExposeHeaders: ['ETag'],
                            MaxAgeSeconds: 3600,
                        },
                    ],
                },
            }),
        )
    } catch (error) {
        console.warn('\x1b[33m%s\x1b[0m', '==>>>>>Warning: Could not configure bucket CORS automatically:', error)
    }

    try {
        await s3.send(
            new PutBucketPolicyCommand({
                Bucket: BUCKET_NAME,
                Policy: JSON.stringify({
                    Version: '2012-10-17',
                    Statement: [
                        {
                            Effect: 'Allow',
                            Principal: { AWS: ['*'] },
                            Action: ['s3:GetObject'],
                            Resource: [`arn:aws:s3:::${BUCKET_NAME}/*`],
                        },
                    ],
                }),
            }),
        )
    } catch (error) {
        console.warn('\x1b[33m%s\x1b[0m', '==>>>>>Warning: Could not configure bucket public policy:', error)
    }
}

export default s3
