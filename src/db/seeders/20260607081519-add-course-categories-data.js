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
                },
                {
                    id: uuidv7(),
                    name: 'JavaScript - Ngôn ngữ sống động của Web',
                },
                {
                    id: uuidv7(),
                    name: 'TypeScript - Viết JavaScript không còn sợ bug',
                },
                {
                    id: uuidv7(),
                    name: 'React - Xây dựng UI theo cách của Meta',
                },
                {
                    id: uuidv7(),
                    name: 'Next.js - Từ React App đến sản phẩm thật',
                },
                {
                    id: uuidv7(),
                    name: 'Express.js - Xây dựng Backend API chuyên nghiệp',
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
