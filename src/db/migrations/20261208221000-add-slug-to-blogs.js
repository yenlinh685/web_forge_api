'use strict'

const toSlug = (text) => {
    const normalized = String(text || 'blog')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')

    return normalized || 'blog'
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        const table = await queryInterface.describeTable('blogs')
        if (table.slug) {
            return
        }

        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.addColumn(
                'blogs',
                'slug',
                {
                    type: Sequelize.STRING(255),
                    allowNull: true,
                    after: 'title',
                },
                { transaction },
            )

            const [rows] = await queryInterface.sequelize.query('SELECT id, title FROM blogs', { transaction })

            for (const row of rows) {
                const baseSlug = toSlug(row.title)
                const shortSuffix = String(row.id).replace(/-/g, '').slice(-6)
                const uniqueSlug = `${baseSlug.slice(0, 240)}-${shortSuffix}`

                await queryInterface.sequelize.query('UPDATE blogs SET slug = :slug WHERE id = :id', {
                    replacements: { slug: uniqueSlug, id: row.id },
                    transaction,
                })
            }

            await queryInterface.changeColumn(
                'blogs',
                'slug',
                {
                    type: Sequelize.STRING(255),
                    allowNull: false,
                    unique: true,
                },
                { transaction },
            )
        })
    },

    async down(queryInterface) {
        const table = await queryInterface.describeTable('blogs')
        if (!table.slug) {
            return
        }

        await queryInterface.removeColumn('blogs', 'slug')
    },
}
