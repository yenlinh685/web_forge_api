/**
 * Resolves a storage path into a full public URL.
 *
 * - If `path` is already an absolute URL (http/https), it is returned as-is.
 * - Otherwise, it is joined with the R2 public base URL from env.
 * - Returns `null` when `path` is falsy.
 */
export function resolveStorageUrl(path: string | null | undefined): string | null {
    if (!path) return null

    const isUrl = /^(https?:)?\/\//.test(path)
    if (isUrl) return path

    const cleanPath = path.replace(/^\/+/, '')
    const baseUrl = (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '')
    const s3Endpoint = (process.env.S3_ENDPOINT || '').replace(/\/+$/, '')
    const bucketName = process.env.S3_BUCKET_NAME

    if (bucketName) {
        const isLocalStorageHost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(baseUrl)
        const isSameAsS3Endpoint = Boolean(s3Endpoint) && baseUrl === s3Endpoint

        // Khi dùng S3 self-hosted (RustFS/MinIO) với path-style mà R2_PUBLIC_URL chưa kèm tên bucket thì tự nối thêm bucket
        if (!baseUrl && s3Endpoint) {
            return `${s3Endpoint}/${bucketName}/${cleanPath}`
        }

        if ((isLocalStorageHost || isSameAsS3Endpoint) && !baseUrl.endsWith(`/${bucketName}`)) {
            return `${baseUrl}/${bucketName}/${cleanPath}`
        }
    }

    return `${baseUrl}/${cleanPath}`
}
