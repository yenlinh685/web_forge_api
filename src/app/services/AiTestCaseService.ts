import { Response } from 'express'

import { BadRequestError, InternalServerError } from '../errors/errors'
import { GenerateCodingTestCasesRequest } from '../validators/api/lessonSchema'
import handleServiceError from '~/utils/handleServiceError'

export interface GeneratedTestCaseItem {
    name: string
    assertion: string
}

interface GeminiStreamChunk {
    candidates?: Array<{
        content?: {
            parts?: Array<{
                text?: string
            }>
        }
        finishReason?: string
    }>
    error?: {
        code?: number
        message?: string
        status?: string
    }
}

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'
const FALLBACK_MODELS = [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3.1-flash-lite-preview',
    'gemma-4-31b-it',
    'gemma-4-26b-a4b-it',
]
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models'

const SYSTEM_INSTRUCTION = `Bạn là trợ lý sư phạm lập trình web trên nền tảng H9N Coding Studio.
Nhiệm vụ của bạn là sinh bộ test case JavaScript tự động để chấm bài thực hành HTML / CSS / JavaScript cho học viên dựa trên tiêu đề, đề bài, gợi ý và các tệp code khởi tạo mà giảng viên cung cấp.

QUY TẮC KỸ THUẬT BẮT BUỘC:
1. Mỗi test case được chạy trực tiếp trong một thẻ <iframe> trình duyệt đã nạp:
   - Nội dung của file .html (đặt trong <body>)
   - Tất cả file .css (nhúng qua <style>)
   - Tất cả file .js (nhúng qua <script>)
2. Bên trong iframe CHỈ cung cấp đúng 2 hàm assertion toàn cục trên \`assert\`:
   - assert.equal(actual, expected, message)   // ném Error(message) nếu actual !== expected
   - assert.notEqual(actual, expected, message) // ném Error(message) nếu actual === expected
   TUYỆT ĐỐI KHÔNG sử dụng assert.ok, assert.isTrue, assert.deepEqual, assert.strictEqual, expect, chai hay thư viện Node.js.
   Khi kiểm tra điều kiện boolean, hãy viết: assert.equal(Boolean(dieuKien), true, 'Thông báo lỗi')
3. Trường "assertion" PHẢI là một chuỗi JavaScript Arrow Function hợp lệ dạng:
   () => {
     ...
   }
   hoặc async () => { ... } để runner thực thi bằng \`new Function('return (' + assertion + ')')()\`.
   KHÔNG bọc trong markdown \`\`\`js, KHÔNG có dấu chấm phẩy ";" dư ở cuối cùng sau dấu "}".
4. Luôn kiểm tra phần tử DOM tồn tại trước khi đọc thuộc tính (ví dụ: \`assert.notEqual(el, null, 'Cần có thẻ h1')\` rồi mới đọc \`el.textContent\`), tránh làm rơi test vì TypeError khó hiểu.
5. Do \`assert.equal\` so sánh nghiêm ngặt (\`===\`), chỉ so sánh giá trị nguyên thủy (string, number, boolean, null) — không so sánh trực tiếp 2 mảng hoặc object.
6. Khi kiểm tra CSS bằng \`window.getComputedStyle(el)\`, lưu ý trình duyệt trả màu dạng \`rgb(...)\` / \`rgba(...)\` và kích thước dạng \`px\`; ưu tiên kiểm tra điều kiện linh hoạt, đúng thực tế trình duyệt.
7. Tên test case ("name") và mọi thông báo lỗi trong assert ("message") phải viết bằng TIẾNG VIỆT ngắn gọn, dễ hiểu cho học viên.
8. Test case phải kiểm tra CÁC YÊU CẦU ĐỀ BÀI đặt ra cho bài giải hoàn chỉnh của học viên (cấu trúc HTML, nội dung, thuộc tính, style CSS, tương tác JS nếu có), không kiểm tra máy móc comment mẫu hay khoảng trắng thừa.`

const buildUserPrompt = (input: GenerateCodingTestCasesRequest['body']) => {
    const count = Math.min(Math.max(Number(input.count) || 5, 1), 10)
    const mode = input.mode === 'append' ? 'append' : 'replace'

    const filesSection = input.files
        .map((file, index) => {
            const access = file.read_only ? 'chỉ đọc' : 'học viên được sửa'
            return `### File ${index + 1}: ${file.file_name} (${access})\n\`\`\`\n${file.code ?? ''}\n\`\`\``
        })
        .join('\n\n')

    const existingSection =
        mode === 'append' && input.existing_test_cases && input.existing_test_cases.length > 0
            ? `\n## TEST CASE HIỆN CÓ (không sinh trùng lặp với các test case này):\n${input.existing_test_cases
                  .map((tc, i) => `${i + 1}. ${tc.name || 'Không tên'}\n${tc.assertion || ''}`)
                  .join('\n\n')}\n`
            : ''

    const hintsSection = input.hints?.trim() ? `\n## GỢI Ý CHO HỌC VIÊN:\n${input.hints.trim()}\n` : ''

    return `Hãy sinh khoảng ${count} test case chất lượng cao cho bài học thực hành dưới đây.

## TIÊU ĐỀ BÀI HỌC:
${input.title.trim()}

## ĐỀ BÀI & HƯỚNG DẪN THỰC HÀNH:
${input.content.trim()}
${hintsSection}
## CẤU TRÚC FILE CODE KHỞI TẠO:
${filesSection}
${existingSection}
Hãy trả về JSON đúng schema gồm mảng \`test_cases\`, mỗi phần tử gồm \`name\` và \`assertion\`.`
}

const stripCodeFence = (value: string) => {
    const trimmed = value.trim()
    const fenceMatch = trimmed.match(/^```(?:javascript|js|ts)?\s*([\s\S]*?)\s*```$/i)
    return fenceMatch ? fenceMatch[1].trim() : trimmed
}

const sanitizeAndValidateAssertion = (rawAssertion: string): string => {
    let cleaned = stripCodeFence(rawAssertion).trim()
    cleaned = cleaned.replace(/;+$/, '').trim()
    cleaned = cleaned.replace(/\bassert\.strictEqual\s*\(/g, 'assert.equal(')

    if (!cleaned) {
        throw new Error('Assertion rỗng')
    }

    // Kiểm tra cú pháp JavaScript hợp lệ với cơ chế eval của iframe runner (chỉ compile, không thực thi)
    new Function(`return (${cleaned})`)

    return cleaned
}

const normalizeTestCaseItem = (
    item: Partial<GeneratedTestCaseItem>,
    fallbackIndex: number,
): GeneratedTestCaseItem | null => {
    if (typeof item.assertion !== 'string' || !item.assertion.trim()) {
        return null
    }

    const assertion = sanitizeAndValidateAssertion(item.assertion)
    const name =
        typeof item.name === 'string' && item.name.trim() ? item.name.trim() : `Kiểm tra yêu cầu ${fallbackIndex + 1}`

    return { name, assertion }
}

const extractCompletedTestCases = (
    buffer: string,
    state: { arrayContentStart: number; scanCursor: number; emittedCount: number },
): GeneratedTestCaseItem[] => {
    const results: GeneratedTestCaseItem[] = []

    if (state.arrayContentStart === -1) {
        const keyIndex = buffer.indexOf('"test_cases"')
        if (keyIndex === -1) return results

        const bracketIndex = buffer.indexOf('[', keyIndex)
        if (bracketIndex === -1) return results

        state.arrayContentStart = bracketIndex + 1
        state.scanCursor = bracketIndex + 1
    }

    let inString = false
    let escape = false
    let depth = 0
    let objStart = -1

    for (let i = state.scanCursor; i < buffer.length; i++) {
        const ch = buffer[i]

        if (inString) {
            if (escape) {
                escape = false
            } else if (ch === '\\') {
                escape = true
            } else if (ch === '"') {
                inString = false
            }
            continue
        }

        if (ch === '"') {
            inString = true
        } else if (ch === '{') {
            if (depth === 0) {
                objStart = i
            }
            depth++
        } else if (ch === '}') {
            if (depth > 0) {
                depth--
                if (depth === 0 && objStart !== -1) {
                    const rawObj = buffer.slice(objStart, i + 1)
                    try {
                        const parsed = JSON.parse(rawObj) as Partial<GeneratedTestCaseItem>
                        const normalized = normalizeTestCaseItem(parsed, state.emittedCount)
                        if (normalized) {
                            results.push(normalized)
                            state.emittedCount++
                        }
                    } catch {
                        // Bỏ qua object lỗi cú pháp, kết thúc stream sẽ parse lại toàn bộ
                    }
                    state.scanCursor = i + 1
                    objStart = -1
                }
            }
        } else if (ch === ']' && depth === 0) {
            state.scanCursor = i + 1
            break
        }
    }

    return results
}

const writeSseEvent = (res: Response, event: string, data: unknown) => {
    if (res.writableEnded || res.destroyed) return
    res.write(`event: ${event}\n`)
    res.write(`data: ${JSON.stringify(data)}\n\n`)
}

const mapGeminiError = (status: number, message?: string) => {
    const detail = message ? ` (${message})` : ''
    if (status === 400 || status === 401 || status === 403) {
        return new BadRequestError({
            message: `GEMINI_API_KEY không hợp lệ hoặc không có quyền truy cập Google AI Studio${detail}.`,
        })
    }
    if (status === 404) {
        return new BadRequestError({
            message: `Model Gemini được cấu hình không tồn tại trên Google AI Studio${detail}.`,
        })
    }
    if (status === 429) {
        return new BadRequestError({
            message: `Google AI Studio đang vượt giới hạn quota / rate limit. Vui lòng thử lại sau ít phút${detail}.`,
        })
    }
    if (status === 503) {
        return new InternalServerError({
            message: `Các model trên Google AI Studio hiện đang quá tải lưu lượng tạm thời (503). Vui lòng thử lại sau ít giây${detail}.`,
        })
    }
    return new InternalServerError({
        message: `Lỗi kết nối Google AI Studio (${status})${detail}`,
    })
}

class AiTestCaseService {
    streamCodingTestCases = async ({
        res,
        payload,
    }: {
        res: Response
        payload: GenerateCodingTestCasesRequest['body']
    }) => {
        const apiKey = process.env.GEMINI_API_KEY?.trim()
        if (!apiKey) {
            throw new BadRequestError({
                message:
                    'Chưa cấu hình GEMINI_API_KEY trên server. Vui lòng tạo API key tại Google AI Studio và thêm vào file .env.',
            })
        }

        const configuredModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL
        const candidateModels = Array.from(new Set([configuredModel, ...FALLBACK_MODELS]))

        const abortController = new AbortController()
        let clientClosed = false

        const handleClose = () => {
            if (!res.writableEnded) {
                clientClosed = true
                abortController.abort()
            }
        }
        res.on('close', handleClose)

        try {
            const requestBody = JSON.stringify({
                systemInstruction: {
                    parts: [{ text: SYSTEM_INSTRUCTION }],
                },
                contents: [
                    {
                        role: 'user',
                        parts: [{ text: buildUserPrompt(payload) }],
                    },
                ],
                generationConfig: {
                    temperature: 0.25,
                    responseMimeType: 'application/json',
                    responseSchema: {
                        type: 'OBJECT',
                        properties: {
                            test_cases: {
                                type: 'ARRAY',
                                description: 'Danh sách các test case kiểm tra bài làm học viên',
                                items: {
                                    type: 'OBJECT',
                                    properties: {
                                        name: {
                                            type: 'STRING',
                                            description: 'Tên mô tả ngắn gọn test case bằng tiếng Việt',
                                        },
                                        assertion: {
                                            type: 'STRING',
                                            description:
                                                'Chuỗi JavaScript arrow function dạng () => { ... } chỉ sử dụng assert.equal và assert.notEqual',
                                        },
                                    },
                                    required: ['name', 'assertion'],
                                },
                            },
                        },
                        required: ['test_cases'],
                    },
                },
            })

            let activeModel = configuredModel
            let geminiRes: globalThis.Response | null = null
            let lastStatus = 500
            let lastErrMsg: string | undefined

            for (const candidate of candidateModels) {
                const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(candidate)}:streamGenerateContent?alt=sse`
                const attemptRes = await fetch(endpoint, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-goog-api-key': apiKey,
                    },
                    body: requestBody,
                    signal: abortController.signal,
                })

                if (attemptRes.ok) {
                    activeModel = candidate
                    geminiRes = attemptRes
                    break
                }

                lastStatus = attemptRes.status
                lastErrMsg = undefined
                try {
                    const errJson = (await attemptRes.json()) as GeminiStreamChunk
                    lastErrMsg = errJson.error?.message
                } catch {
                    // ignore json parse error
                }

                const shouldFallback =
                    attemptRes.status === 404 ||
                    attemptRes.status === 503 ||
                    attemptRes.status === 429 ||
                    attemptRes.status >= 500 ||
                    /no longer available|not found for API version|high demand/i.test(lastErrMsg ?? '')

                if (!shouldFallback) {
                    throw mapGeminiError(attemptRes.status, lastErrMsg)
                }
            }

            if (!geminiRes) {
                throw mapGeminiError(lastStatus, lastErrMsg)
            }

            if (!geminiRes.body) {
                throw new InternalServerError({
                    message: 'Google AI Studio không trả về luồng dữ liệu streaming.',
                })
            }

            const model = activeModel

            res.status(200)
            res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
            res.setHeader('Cache-Control', 'no-cache, no-transform')
            res.setHeader('Connection', 'keep-alive')
            res.setHeader('X-Accel-Buffering', 'no')
            if (typeof res.flushHeaders === 'function') {
                res.flushHeaders()
            }

            writeSseEvent(res, 'start', {
                model,
                mode: payload.mode === 'append' ? 'append' : 'replace',
            })

            const reader = geminiRes.body.getReader()
            const decoder = new TextDecoder('utf-8')
            let sseLineBuffer = ''
            let fullJsonText = ''
            const scanState = { arrayContentStart: -1, scanCursor: 0, emittedCount: 0 }
            const streamedItems: GeneratedTestCaseItem[] = []

            const processSseFrame = (frame: string) => {
                const dataLines = frame
                    .split(/\r?\n/)
                    .filter((line) => line.startsWith('data:'))
                    .map((line) => line.slice(5).trimStart())

                if (dataLines.length === 0) return

                const rawData = dataLines.join('\n').trim()
                if (!rawData || rawData === '[DONE]') return

                let chunk: GeminiStreamChunk
                try {
                    chunk = JSON.parse(rawData) as GeminiStreamChunk
                } catch {
                    return
                }

                if (chunk.error?.message) {
                    throw new Error(chunk.error.message)
                }

                const textDelta = chunk.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? ''

                if (!textDelta) return

                fullJsonText += textDelta
                writeSseEvent(res, 'chunk', {
                    delta: textDelta,
                    total_length: fullJsonText.length,
                })

                const newlyCompleted = extractCompletedTestCases(fullJsonText, scanState)
                for (const item of newlyCompleted) {
                    const index = streamedItems.length
                    streamedItems.push(item)
                    writeSseEvent(res, 'test_case', {
                        index,
                        test_case: item,
                    })
                }
            }

            while (!clientClosed) {
                const { value, done } = await reader.read()
                if (done) break

                sseLineBuffer += decoder.decode(value, { stream: true })
                const frames = sseLineBuffer.split(/\r?\n\r?\n/)
                sseLineBuffer = frames.pop() ?? ''

                for (const frame of frames) {
                    if (frame.trim()) {
                        processSseFrame(frame)
                    }
                }
            }

            if (sseLineBuffer.trim() && !clientClosed) {
                processSseFrame(sseLineBuffer)
            }

            if (clientClosed) {
                return
            }

            let finalList = streamedItems
            if (fullJsonText.trim()) {
                try {
                    const cleanedJsonText = stripCodeFence(fullJsonText)
                    const parsedFull = JSON.parse(cleanedJsonText) as {
                        test_cases?: Array<Partial<GeneratedTestCaseItem>>
                    }
                    if (Array.isArray(parsedFull.test_cases)) {
                        const normalizedFull: GeneratedTestCaseItem[] = []
                        parsedFull.test_cases.forEach((item, idx) => {
                            try {
                                const normalized = normalizeTestCaseItem(item, idx)
                                if (normalized) normalizedFull.push(normalized)
                            } catch {
                                // Bỏ qua phần tử assertion lỗi cú pháp
                            }
                        })

                        if (normalizedFull.length > streamedItems.length) {
                            for (let i = streamedItems.length; i < normalizedFull.length; i++) {
                                writeSseEvent(res, 'test_case', {
                                    index: i,
                                    test_case: normalizedFull[i],
                                })
                            }
                        }

                        if (normalizedFull.length > 0) {
                            finalList = normalizedFull
                        }
                    }
                } catch {
                    // Fallback về các item đã stream hợp lệ nếu JSON cuối bị cắt
                }
            }

            if (finalList.length === 0) {
                writeSseEvent(res, 'error', {
                    message: 'AI chưa sinh được test case hợp lệ nào. Hãy bổ sung thêm mô tả đề bài hoặc thử lại.',
                })
            } else {
                writeSseEvent(res, 'done', {
                    model,
                    count: finalList.length,
                    test_cases: finalList,
                })
            }

            res.end()
        } catch (error) {
            if (clientClosed || abortController.signal.aborted) {
                if (!res.writableEnded) res.end()
                return
            }

            if (res.headersSent) {
                writeSseEvent(res, 'error', {
                    message: error instanceof Error ? error.message : 'Lỗi khi streaming test case từ Google AI Studio',
                })
                if (!res.writableEnded) res.end()
                return
            }

            return handleServiceError(error)
        } finally {
            res.off('close', handleClose)
        }
    }
}

export default new AiTestCaseService()
