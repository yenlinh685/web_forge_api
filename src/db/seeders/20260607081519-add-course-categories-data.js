'use strict'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { v7: uuidv7 } = require('uuid')

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.bulkInsert(
            'course_categories',
            [
                {
                    id: uuidv7(),
                    name: 'HTML & CSS - Nền tảng xây dựng giao diện web',
                    description: `
# Làm chủ HTML & CSS để xây dựng mọi giao diện web

Mọi trang web bạn thấy đều bắt đầu từ HTML và CSS. Khóa học này không chỉ dạy bạn viết code — mà dạy bạn **tư duy của một frontend developer**: cách phân tích thiết kế, cách tổ chức code có thể mở rộng và cách biến Figma thành giao diện thật.

## Bạn sẽ học được gì?

- Nắm vững **HTML5 semantic** — viết markup có ý nghĩa, thân thiện SEO
- Thành thạo **CSS3**: cascade, specificity, box model và stacking context
- Áp dụng chuẩn đặt tên **BEM** để tổ chức CSS không bị rối
- Làm chủ **Flexbox** và **CSS Grid** — hai layout engine của web hiện đại
- Xây dựng giao diện **Responsive** mượt mà trên mọi màn hình
- Phân tích và chuyển đổi thiết kế Figma thành code thực tế
- Thực chiến qua 2 dự án hoàn chỉnh từ đầu đến cuối
`,
                },
                {
                    id: uuidv7(),
                    name: 'JavaScript - Ngôn ngữ sống động của Web',
                    description: `
# Hiểu JavaScript thật sự, không chỉ học cú pháp

Nhiều người học JavaScript nhưng vẫn mơ hồ về Closure, Event Loop hay Prototype. Khóa học này đi vào **bản chất** của ngôn ngữ — giúp bạn không chỉ viết được code mà còn hiểu *tại sao* code hoạt động như vậy, và debug khi nó không chạy như mong đợi.

## Bạn sẽ học được gì?

- Hiểu sâu **Scope**, **Closure** và **Execution Context** — thứ gây ra hầu hết bug khó chịu
- Nắm chắc **Prototype chain** và cách JavaScript xử lý kế thừa
- Viết code hiện đại với **ES6+**: destructuring, spread, optional chaining, nullish coalescing
- Giải quyết bất đồng bộ đúng cách với **Promise**, **async/await** và **Event Loop**
- Thao tác **DOM** thành thạo — không cần jQuery
- Giao tiếp với server qua **Fetch API** và xử lý lỗi chuyên nghiệp
- Áp dụng **Design Patterns** vào code thực tế: Module, Observer, Factory
`,
                },
                {
                    id: uuidv7(),
                    name: 'TypeScript - Viết JavaScript không còn sợ bug',
                    description: `
# TypeScript: Khi JavaScript có thêm "lưới an toàn"

Bạn đã từng mất hàng giờ debug chỉ vì một biến undefined? TypeScript giải quyết điều đó. Khóa học này không chỉ dạy cú pháp TypeScript mà còn hướng dẫn bạn **tư duy kiểu dữ liệu** — cách thiết kế type system giúp codebase dễ đọc, dễ refactor và ít lỗi hơn.

## Bạn sẽ học được gì?

- Hiểu **tại sao TypeScript** — và khi nào nên (không nên) dùng
- Thành thạo Type System: **union**, **intersection**, **literal**, **conditional types**
- Viết code tái sử dụng cực mạnh với **Generics**
- Khai thác **Utility Types** có sẵn: Partial, Required, Pick, Omit, ReturnType
- Phân biệt **Interface** vs **Type Alias** — dùng cái nào và khi nào
- Tích hợp TypeScript vào dự án **React** và **Node.js / Express** thực tế
- Cấu hình **tsconfig.json** hợp lý cho từng môi trường
`,
                },
                {
                    id: uuidv7(),
                    name: 'React - Xây dựng UI theo cách của Meta',
                    description: `
# React: Tư duy component, state và side effect

React không khó — nhưng React dễ bị dùng sai. Khóa học này tập trung vào **mental model đúng**: khi nào dùng state, khi nào dùng ref, tại sao component re-render và làm thế nào để tránh render thừa. Bạn sẽ ra khỏi khóa học với khả năng tự thiết kế kiến trúc component hợp lý.

## Bạn sẽ học được gì?

- Hiểu **React rendering model** — tại sao và khi nào component re-render
- Dùng đúng mục đích: **useState**, **useEffect**, **useRef**, **useMemo**, **useCallback**
- Xây dựng **Custom Hooks** tách logic ra khỏi UI, tái sử dụng được
- Quản lý state phức tạp với **Context API** và **Redux Toolkit**
- Điều hướng linh hoạt với **React Router v6** — nested routes, guards, lazy load
- Fetch data thông minh với **TanStack Query**: caching, revalidation, optimistic updates
- Tối ưu hiệu năng thực sự: **code splitting**, **memo**, **virtualization**
`,
                },
                {
                    id: uuidv7(),
                    name: 'Next.js - Từ React App đến sản phẩm thật',
                    description: `
# Next.js: Framework đưa React lên production

React cho bạn sức mạnh xây dựng UI — Next.js cho bạn mọi thứ còn lại: routing, rendering, optimization, deployment. Khóa học này tập trung vào **App Router** và các pattern hiện đại, giúp bạn xây dựng ứng dụng web đầy đủ chức năng, nhanh, SEO-friendly và sẵn sàng cho người dùng thật.

## Bạn sẽ học được gì?

- Hiểu sâu **App Router**: Server Components, Client Components và ranh giới giữa chúng
- Chọn đúng chiến lược render: **SSR**, **SSG**, **ISR**, **CSR** — theo từng use case
- Viết **Server Actions** thay thế API route cho các tác vụ đơn giản
- Tối ưu **SEO** tự động với Metadata API và structured data
- Xử lý hình ảnh cực nhanh với **next/image** và font zero-layout-shift với **next/font**
- Bảo vệ route và xử lý auth flow bằng **Middleware**
- Deploy lên **Vercel** và hiểu cách cấu hình môi trường production chuẩn
`,
                },
                {
                    id: uuidv7(),
                    name: 'Express.js - Xây dựng Backend API chuyên nghiệp',
                    description: `
# Express.js: Nơi logic nghiệp vụ thật sự sống

Frontend đẹp đến đâu cũng cần backend vững. Khóa học này hướng dẫn bạn xây dựng **REST API production-ready** với Express.js và TypeScript — từ thiết kế database, xác thực người dùng, upload file cho đến bảo mật và deployment lên server thật.

## Bạn sẽ học được gì?

- Thiết kế **REST API** chuẩn với Express.js + TypeScript + class-based architecture
- Viết **Middleware** xử lý auth, logging, rate limiting và error handling tập trung
- Làm việc với **MySQL** qua Sequelize ORM — migration, seeding, association
- Xác thực người dùng an toàn với **JWT**, **Refresh Token** và Cookie strategy
- Upload và quản lý file với **Multer** + **AWS S3** presigned URL
- Bảo vệ API: **CORS**, **Helmet**, **Rate Limit**, input validation với Zod
- Deploy Node.js lên **VPS** thật — Nginx reverse proxy, PM2, SSL với Certbot
`,
                },
            ],
            {
                ignoreDuplicates: true,
            },
        )
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.bulkDelete('course_categories', null, {})
    },
}
