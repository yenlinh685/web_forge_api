'use strict'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { v7: uuidv7 } = require('uuid')

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        const existingRoadmaps = await queryInterface.sequelize.query(
            `SELECT id, slug FROM roadmaps WHERE slug IN ('frontend-developer', 'backend-nodejs')`,
            { type: Sequelize.QueryTypes.SELECT },
        )

        const existingSlugs = new Set(existingRoadmaps.map((item) => item.slug))

        const courses = await queryInterface.sequelize.query(
            `SELECT c.id, c.title, c.slug, cat.name AS category_name
             FROM courses c
             LEFT JOIN course_categories cat ON cat.id = c.category_id
             WHERE c.status = 'PUBLISHED'`,
            { type: Sequelize.QueryTypes.SELECT },
        )

        const findCoursesByKeyword = (keywords) => {
            const lowerKeywords = keywords.map((k) => k.toLowerCase())
            return courses.filter((course) => {
                const haystack = `${course.title || ''} ${course.slug || ''} ${course.category_name || ''}`.toLowerCase()
                return lowerKeywords.some((kw) => haystack.includes(kw))
            })
        }

        const roadmapsToInsert = []
        const checkpointsToInsert = []
        const checkpointCoursesToInsert = []

        const addCheckpointCourses = (checkpointId, matchedCourses, note) => {
            matchedCourses.slice(0, 2).forEach((course, idx) => {
                checkpointCoursesToInsert.push({
                    id: uuidv7(),
                    checkpoint_id: checkpointId,
                    course_id: course.id,
                    sort_order: idx + 1,
                    is_required: true,
                    note,
                })
            })
        }

        if (!existingSlugs.has('frontend-developer')) {
            const frontendId = uuidv7()
            roadmapsToInsert.push({
                id: frontendId,
                title: 'Lộ trình Frontend Developer',
                slug: 'frontend-developer',
                subtitle: 'Từ nền tảng HTML/CSS đến React, TypeScript & Next.js thực chiến',
                description:
                    'Lộ trình bài bản giúp bạn làm chủ giao diện web hiện đại, tư duy component, tối ưu hiệu năng và xây dựng sản phẩm hoàn chỉnh đạt chuẩn doanh nghiệp.',
                icon_name: 'CodeXml',
                accent_color: '#006B57',
                estimated_duration: '4 - 6 tháng',
                status: 'PUBLISHED',
                sort_order: 10,
            })

            const feCheckpoints = [
                {
                    title: 'HTML5, CSS3 & Tư duy Responsive',
                    summary: 'Nắm vững cấu trúc ngữ nghĩa, Flexbox, Grid và kỹ thuật dàn trang đa thiết bị.',
                    phase_label: 'Giai đoạn 1: Nền tảng Web',
                    level: 'BEGINNER',
                    node_type: 'CORE',
                    estimated_hours: 24,
                    is_optional: false,
                    keywords: ['html', 'css'],
                    note: 'Khóa học nền tảng bắt buộc',
                    detail: `### Mục tiêu chặng đường\nHiểu cách trình duyệt phân tích DOM/CSSOM và xây dựng giao diện responsive mượt mà trên cả mobile lẫn desktop.\n\n### Trọng tâm kiến thức\n- Semantic HTML5 & chuẩn SEO/Accessibility cơ bản\n- CSS Box Model, Flexbox, CSS Grid & Custom Properties\n- Media Queries và tư duy Mobile-First`,
                    resources: JSON.stringify({
                        skills: ['Semantic HTML', 'Flexbox', 'CSS Grid', 'Responsive Design'],
                        deliverables: [
                            'Cắt giao diện Landing Page chuẩn responsive trên 375px & 1440px',
                            'Tổ chức CSS biến màu (Design Tokens) sạch sẽ',
                        ],
                        external_links: [
                            { label: 'MDN Web Docs - CSS Layout', url: 'https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout' },
                        ],
                    }),
                },
                {
                    title: 'JavaScript Cốt lõi & Bất đồng bộ',
                    summary: 'Làm chủ ES6+, Closure, Event Loop, DOM Manipulation và gọi API bất đồng bộ.',
                    phase_label: 'Giai đoạn 1: Nền tảng Web',
                    level: 'BEGINNER',
                    node_type: 'MILESTONE',
                    estimated_hours: 36,
                    is_optional: false,
                    keywords: ['javascript', 'js'],
                    note: 'Nền tảng tư duy lập trình Frontend',
                    detail: `### Mục tiêu chặng đường\nXây dựng tư duy lập trình vững chắc với JavaScript hiện đại trước khi bước vào framework.\n\n### Trọng tâm kiến thức\n- Scope, Closure, Prototype & \`this\`\n- Promise, \`async/await\`, Fetch API & xử lý lỗi\n- Thao tác DOM, Event Delegation và lưu trữ LocalStorage`,
                    resources: JSON.stringify({
                        skills: ['ES6+', 'Async/Await', 'Event Loop', 'DOM API'],
                        deliverables: [
                            'Xây dựng ứng dụng Todo/Weather gọi dữ liệu từ REST API thực tế',
                            'Hiểu rõ luồng thực thi Microtask & Macrotask',
                        ],
                        external_links: [
                            { label: 'JavaScript.info', url: 'https://javascript.info/' },
                        ],
                    }),
                },
                {
                    title: 'TypeScript cho Ứng dụng An toàn Kiểu',
                    summary: 'Kiểm soát kiểu dữ liệu, Generics, Utility Types và tích hợp chuẩn vào dự án lớn.',
                    phase_label: 'Giai đoạn 2: Hệ sinh thái hiện đại',
                    level: 'INTERMEDIATE',
                    node_type: 'CORE',
                    estimated_hours: 18,
                    is_optional: false,
                    keywords: ['typescript', 'ts'],
                    note: 'Giảm lỗi runtime khi làm việc nhóm',
                    detail: `### Mục tiêu chặng đường\nViết code rõ ràng, dễ bảo trì và tự động gợi ý thông minh với TypeScript.\n\n### Trọng tâm kiến thức\n- Interface vs Type, Union & Narrowing\n- Generics và các Utility Types thông dụng\n- Định kiểu cho API response và props Component`,
                    resources: JSON.stringify({
                        skills: ['TypeScript', 'Generics', 'Type Narrowing', 'Strict Mode'],
                        deliverables: ['Chuyển đổi module JS sang TypeScript strict mode không còn \`any\`'],
                    }),
                },
                {
                    title: 'ReactJS & Quản lý Trạng thái',
                    summary: 'Tư duy Component, Hooks, React Query, State Management và tối ưu render.',
                    phase_label: 'Giai đoạn 2: Hệ sinh thái hiện đại',
                    level: 'INTERMEDIATE',
                    node_type: 'PROJECT',
                    estimated_hours: 45,
                    is_optional: false,
                    keywords: ['react'],
                    note: 'Trọng tâm tuyển dụng Frontend',
                    detail: `### Mục tiêu chặng đường\nXây dựng Single Page Application hoàn chỉnh, tách biệt logic và giao diện tái sử dụng.\n\n### Trọng tâm kiến thức\n- Component Lifecycle, \`useState\`, \`useEffect\`, \`useMemo\`, Custom Hooks\n- Quản lý server state với TanStack Query và client state với Redux Toolkit\n- Tối ưu hiệu năng và xử lý form với React Hook Form + Zod`,
                    resources: JSON.stringify({
                        skills: ['React Hooks', 'TanStack Query', 'Redux Toolkit', 'Zod'],
                        deliverables: ['Hoàn thành Dashboard quản lý có phân trang, tìm kiếm và xác thực'],
                    }),
                },
                {
                    title: 'Next.js App Router & Sản phẩm Thực chiến',
                    summary: 'Server Components, SSR/ISR, SEO, tối ưu Core Web Vitals và deploy production.',
                    phase_label: 'Giai đoạn 3: Chuyên sâu & Portfolio',
                    level: 'ADVANCED',
                    node_type: 'CAPSTONE',
                    estimated_hours: 40,
                    is_optional: false,
                    keywords: ['next', 'nextjs'],
                    note: 'Dự án tốt nghiệp chuẩn doanh nghiệp',
                    detail: `### Mục tiêu chặng đường\nLàm chủ kiến trúc Fullstack React với Next.js App Router để sẵn sàng đi làm.\n\n### Trọng tâm kiến thức\n- Server vs Client Components, Streaming & Suspense\n- Metadata SEO, Middleware bảo vệ route và tối ưu hình ảnh\n- Tích hợp Tailwind CSS + shadcn/ui và triển khai CI/CD`,
                    resources: JSON.stringify({
                        skills: ['Next.js App Router', 'SSR/ISR', 'Tailwind CSS', 'Web Performance'],
                        deliverables: ['Hoàn thiện sản phẩm thực chiến có triển khai live phục vụ phỏng vấn'],
                    }),
                },
            ]

            feCheckpoints.forEach((cp, index) => {
                const cpId = uuidv7()
                checkpointsToInsert.push({
                    id: cpId,
                    roadmap_id: frontendId,
                    title: cp.title,
                    summary: cp.summary,
                    detail: cp.detail,
                    phase_label: cp.phase_label,
                    level: cp.level,
                    node_type: cp.node_type,
                    estimated_hours: cp.estimated_hours,
                    resources: cp.resources,
                    sort_order: (index + 1) * 10,
                    is_optional: cp.is_optional,
                })
                addCheckpointCourses(cpId, findCoursesByKeyword(cp.keywords), cp.note)
            })
        }

        if (!existingSlugs.has('backend-nodejs')) {
            const backendId = uuidv7()
            roadmapsToInsert.push({
                id: backendId,
                title: 'Lộ trình Backend Node.js',
                slug: 'backend-nodejs',
                subtitle: 'Thiết kế API, Cơ sở dữ liệu MySQL/Redis, Bảo mật & Hệ thống thời gian thực',
                description:
                    'Trang bị kiến thức từ nền tảng HTTP, kiến trúc RESTful API với Express/TypeScript đến thiết kế schema SQL, caching Redis, hàng đợi BullMQ và Socket.IO.',
                icon_name: 'Server',
                accent_color: '#0F766E',
                estimated_duration: '4 - 5 tháng',
                status: 'PUBLISHED',
                sort_order: 20,
            })

            const beCheckpoints = [
                {
                    title: 'Mạng máy tính, HTTP & Node.js Runtime',
                    summary: 'Hiểu sâu cơ chế Event Loop, Streams, File System và giao thức HTTP/REST.',
                    phase_label: 'Giai đoạn 1: Nền tảng Server',
                    level: 'BEGINNER',
                    node_type: 'CORE',
                    estimated_hours: 20,
                    is_optional: false,
                    keywords: ['javascript', 'typescript'],
                    note: 'Kiến thức cốt lõi trước khi viết API',
                    detail: `### Mục tiêu chặng đường\nHiểu cách server xử lý đồng thời hàng nghìn request mà không bị block luồng chính.\n\n### Trọng tâm kiến thức\n- Mô hình Client-Server, HTTP Methods, Status Codes, Headers & Cookies\n- Node.js Event Loop, Buffer, Stream và biến môi trường`,
                    resources: JSON.stringify({
                        skills: ['HTTP/REST', 'Node.js Runtime', 'Event Loop', 'TypeScript'],
                        deliverables: ['Viết CLI tool và HTTP server thuần xử lý JSON/Static file'],
                    }),
                },
                {
                    title: 'Express.js, Validation & Phân tầng Kiến trúc',
                    summary: 'Tổ chức Router -> Middleware -> Controller -> Service và validate dữ liệu với Zod.',
                    phase_label: 'Giai đoạn 2: Xây dựng RESTful API',
                    level: 'INTERMEDIATE',
                    node_type: 'MILESTONE',
                    estimated_hours: 30,
                    is_optional: false,
                    keywords: ['express', 'node'],
                    note: 'Khóa học trọng tâm Backend',
                    detail: `### Mục tiêu chặng đường\nThiết kế API sạch sẽ, dễ mở rộng với cơ chế bắt lỗi tập trung và kiểm tra đầu vào chặt chẽ.\n\n### Trọng tâm kiến thức\n- Mô hình Controller / Service / Repository\n- Middleware xác thực JWT, phân quyền RBAC và xử lý lỗi toàn cục\n- Validate request body/query/params với Zod`,
                    resources: JSON.stringify({
                        skills: ['Express.js', 'Zod Validation', 'JWT Auth', 'Error Handling'],
                        deliverables: ['Xây dựng bộ API CRUD chuẩn hóa có phân trang và phân quyền admin/user'],
                    }),
                },
                {
                    title: 'Thiết kế Cơ sở dữ liệu MySQL & ORM',
                    summary: 'Chuẩn hóa bảng, đánh Index, Transaction, Migration & tối ưu truy vấn N+1.',
                    phase_label: 'Giai đoạn 2: Xây dựng RESTful API',
                    level: 'INTERMEDIATE',
                    node_type: 'PROJECT',
                    estimated_hours: 32,
                    is_optional: false,
                    keywords: ['sql', 'database', 'express'],
                    note: 'Tối ưu truy vấn & toàn vẹn dữ liệu',
                    detail: `### Mục tiêu chặng đường\nThiết kế lược đồ cơ sở dữ liệu quan hệ vững chắc, đảm bảo toàn vẹn dữ liệu khi có đồng thời.\n\n### Trọng tâm kiến thức\n- Quan hệ 1-1, 1-N, N-N và khóa ngoại (CASCADE / RESTRICT)\n- Đánh Index hợp lý, viết Migration/Seeder và dùng Transaction\n- Phòng tránh N+1 query bằng batch query & eager loading`,
                    resources: JSON.stringify({
                        skills: ['MySQL', 'Sequelize ORM', 'Indexing', 'Transactions'],
                        deliverables: ['Thiết kế ERD và hệ thống migration cho nền tảng học tập'],
                    }),
                },
                {
                    title: 'Redis Cache, Queue & Realtime Socket.IO',
                    summary: 'Tăng tốc phản hồi với Redis, xử lý tác vụ nền BullMQ và thông báo thời gian thực.',
                    phase_label: 'Giai đoạn 3: Hiệu năng & Mở rộng',
                    level: 'ADVANCED',
                    node_type: 'CAPSTONE',
                    estimated_hours: 28,
                    is_optional: false,
                    keywords: ['express', 'next'],
                    note: 'Kiến trúc hệ thống thực chiến',
                    detail: `### Mục tiêu chặng đường\nNâng cấp hệ thống Backend đáp ứng tải cao và tương tác thời gian thực.\n\n### Trọng tâm kiến thức\n- Caching chiến lược Cache-Aside & Rate Limiting bằng Redis\n- Đẩy tác vụ gửi mail/xử lý nặng sang BullMQ Worker\n- Kết nối WebSocket / Socket.IO cho bình luận và thông báo live`,
                    resources: JSON.stringify({
                        skills: ['Redis', 'BullMQ', 'Socket.IO', 'Docker Compose'],
                        deliverables: ['Triển khai đầy đủ API + Redis + MySQL bằng Docker Compose'],
                    }),
                },
            ]

            beCheckpoints.forEach((cp, index) => {
                const cpId = uuidv7()
                checkpointsToInsert.push({
                    id: cpId,
                    roadmap_id: backendId,
                    title: cp.title,
                    summary: cp.summary,
                    detail: cp.detail,
                    phase_label: cp.phase_label,
                    level: cp.level,
                    node_type: cp.node_type,
                    estimated_hours: cp.estimated_hours,
                    resources: cp.resources,
                    sort_order: (index + 1) * 10,
                    is_optional: cp.is_optional,
                })
                addCheckpointCourses(cpId, findCoursesByKeyword(cp.keywords), cp.note)
            })
        }

        if (roadmapsToInsert.length > 0) {
            await queryInterface.bulkInsert('roadmaps', roadmapsToInsert)
        }
        if (checkpointsToInsert.length > 0) {
            await queryInterface.bulkInsert('roadmap_checkpoints', checkpointsToInsert)
        }
        if (checkpointCoursesToInsert.length > 0) {
            await queryInterface.bulkInsert('roadmap_checkpoint_courses', checkpointCoursesToInsert, {
                ignoreDuplicates: true,
            })
        }
    },

    async down(queryInterface) {
        await queryInterface.bulkDelete('roadmaps', {
            slug: ['frontend-developer', 'backend-nodejs'],
        })
    },
}
